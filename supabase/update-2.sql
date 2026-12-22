-- UAP Events, update 2: admins can hide or delete events that are over.
-- Run after update-1.sql: paste all of this into Supabase > SQL Editor and press Run, once.
-- Events that are already saved are kept, and stay visible until an admin hides them.
begin;

-- Empty means visible. Otherwise, when an admin hid the event.
alter table public.events add column hidden_at timestamptz;

drop policy "Everyone reads published events" on public.events;
create policy "Everyone reads published events" on public.events for select to anon, authenticated
  using (status in ('approved', 'cancelled') and hidden_at is null);

-- Remember which event later uploads belong to, so that deleting an event finds all of its files.
alter table private.uploads add column event_id uuid;

create or replace function private.save_details(event uuid, d jsonb, pass uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare r public.events := private.read_details(d, coalesce((select sessions from public.events where id = event), '[]'));
begin
  if pass is not null then
    perform private.use_pass(pass);
    update private.uploads set event_id = event where id = pass;
  end if;
  update public.events set title = r.title, dept = r.dept, organiser = r.organiser, venue = r.venue,
    date = r.date, start_time = r.start_time, end_time = r.end_time, sessions = r.sessions, about = r.about,
    speaker = r.speaker, audience = r.audience, poster_path = coalesce(private.find_file('posters', pass), poster_path)
    where id = event;
  update public.event_requests set contact_name = btrim(d->>'contactName'), contact_email = btrim(d->>'contactEmail'),
    faculty = btrim(d->>'faculty'), proof_path = coalesce(private.find_file('proofs', pass), proof_path)
    where event_id = event;
end $$;

-- An event is over when its last session has ended.
create function private.is_over(sessions jsonb) returns boolean
language sql stable set search_path = '' as $$
  select max((s->>'date')::date + (s->>'end')::time) <= now() at time zone 'Asia/Dhaka' from jsonb_array_elements(sessions) s
$$;

create function public.hide_event(event uuid, hide boolean) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'Only admins can do this.'; end if;
  update public.events set hidden_at = case when hide then now() end where id = event and (not hide or private.is_over(sessions));
  if not found then raise exception 'Only events that are over can be hidden.'; end if;
end $$;

-- Deletes the event and its contact details, and returns its files so the site can delete them too.
create function public.delete_event(event uuid) returns table (bucket text, path text)
language plpgsql volatile security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'Only admins can do this.'; end if;
  delete from public.events e where e.id = event and private.is_over(e.sessions);
  if not found then raise exception 'Only events that are over can be deleted.'; end if;
  return query select o.bucket_id::text, o.name::text from storage.objects o
    where o.bucket_id in ('posters', 'proofs') and split_part(o.name, '/', 1) in
      (select event::text union select u.id::text from private.uploads u where u.event_id = event);
end $$;

create policy "Admins see posters" on storage.objects for select to authenticated
  using (bucket_id = 'posters' and (select private.is_admin()));
create policy "Admins remove event files" on storage.objects for delete to authenticated
  using (bucket_id in ('posters', 'proofs') and (select private.is_admin()));

revoke execute on function private.save_details(uuid, jsonb, uuid), private.is_over(jsonb), public.hide_event(uuid, boolean), public.delete_event(uuid) from public, anon, authenticated;
grant execute on function public.hide_event(uuid, boolean), public.delete_event(uuid) to authenticated;

commit;
