-- UAP Events, update 1: several sessions per event, and event photos for the film strip.
-- Run setup.sql first (once). Then paste all of this into Supabase > SQL Editor and press Run, once.
-- Events that are already saved are kept.
begin;

-- Sessions -------------------------------------------------------------
-- Each event has 1 to 6 sessions: {"label", "venue", "date", "start", "end"}, earliest first.
-- The older venue, date, start_time and end_time columns always hold the first session.

alter table public.events add column sessions jsonb;
update public.events set sessions = jsonb_build_array(jsonb_build_object('label', '', 'venue', venue,
  'date', to_char(date, 'YYYY-MM-DD'), 'start', to_char(start_time, 'HH24:MI'), 'end', to_char(end_time, 'HH24:MI')));
alter table public.events alter column sessions set not null,
  add check (jsonb_typeof(sessions) = 'array' and jsonb_array_length(sessions) between 1 and 6);

-- Check the sessions and return them tidy and in order. A session that has passed is refused,
-- unless it is already saved, so an event can still be edited after its first session.
create function private.read_sessions(d jsonb, saved jsonb) returns jsonb
language plpgsql stable set search_path = '' as $$
declare
  sent jsonb := coalesce(d->'sessions', jsonb_build_array(d));
  campus timestamp := now() at time zone 'Asia/Dhaka';
  s jsonb; one jsonb; day date; t1 time; t2 time; tidy jsonb := '[]'; first_day date;
begin
  if jsonb_typeof(sent) <> 'array' or jsonb_array_length(sent) not between 1 and 6 then
    raise exception 'Add between 1 and 6 sessions.'; end if;
  for s in select value from jsonb_array_elements(sent) loop
    day := (s->>'date')::date; t1 := (s->>'start')::time; t2 := (s->>'end')::time;
    if day is null or t1 is null or t2 is null or coalesce(s->>'venue', '') not in ('Auditorium', 'Plaza') then
      raise exception 'Every session needs a place, a date and times.'; end if;
    if t2 <= t1 then raise exception 'Each session must end after it starts.'; end if;
    if char_length(btrim(coalesce(s->>'label', ''))) > 60 then raise exception 'Keep session names under 60 characters.'; end if;
    one := jsonb_build_object('label', btrim(coalesce(s->>'label', '')), 'venue', s->>'venue', 'date', to_char(day, 'YYYY-MM-DD'),
      'start', to_char(t1, 'HH24:MI'), 'end', to_char(t2, 'HH24:MI'));
    if day + t2 <= campus and not exists (select 1 from jsonb_array_elements(saved) o where o.value - 'label' = one - 'label') then
      raise exception 'This date or time has passed.'; end if;
    if day > campus::date + 365 then raise exception 'Choose a date within one year.'; end if;
    if exists (select 1 from jsonb_array_elements(tidy) o where o.value->>'venue' = one->>'venue' and o.value->>'date' = one->>'date'
      and o.value->>'start' < one->>'end' and one->>'start' < o.value->>'end') then
      raise exception 'Two sessions overlap in the same place.'; end if;
    tidy := tidy || one;
  end loop;
  select jsonb_agg(value order by value->>'date', value->>'start', value->>'venue'), min((value->>'date')::date)
    into tidy, first_day from jsonb_array_elements(tidy);
  if (tidy->-1->>'date')::date > first_day + 60 then raise exception 'Keep all sessions within 60 days.'; end if;
  return tidy;
end $$;

drop function private.read_details(jsonb);
create function private.read_details(d jsonb, saved jsonb default '[]') returns public.events
language plpgsql stable set search_path = '' as $$
declare r public.events;
begin
  r.title := btrim(d->>'title'); r.dept := d->>'dept'; r.organiser := btrim(d->>'organiser');
  r.about := btrim(d->>'about'); r.speaker := btrim(coalesce(d->>'speaker', '')); r.audience := d->>'audience';
  r.sessions := private.read_sessions(d, saved);
  r.venue := r.sessions->0->>'venue'; r.date := (r.sessions->0->>'date')::date;
  r.start_time := (r.sessions->0->>'start')::time; r.end_time := (r.sessions->0->>'end')::time;
  return r;
end $$;

create or replace function private.save_details(event uuid, d jsonb, pass uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare r public.events := private.read_details(d, coalesce((select sessions from public.events where id = event), '[]'));
begin
  if pass is not null then perform private.use_pass(pass); end if;
  update public.events set title = r.title, dept = r.dept, organiser = r.organiser, venue = r.venue,
    date = r.date, start_time = r.start_time, end_time = r.end_time, sessions = r.sessions, about = r.about,
    speaker = r.speaker, audience = r.audience, poster_path = coalesce(private.find_file('posters', pass), poster_path)
    where id = event;
  update public.event_requests set contact_name = btrim(d->>'contactName'), contact_email = btrim(d->>'contactEmail'),
    faculty = btrim(d->>'faculty'), proof_path = coalesce(private.find_file('proofs', pass), proof_path)
    where event_id = event;
end $$;

revoke execute on function private.read_sessions(jsonb, jsonb), private.read_details(jsonb, jsonb),
  private.save_details(uuid, jsonb, uuid) from public, anon, authenticated;

-- Event photos ---------------------------------------------------------
-- Everyone can see them. Only admins can add or remove them.

create table public.photos (
  id uuid primary key default gen_random_uuid(),
  path text not null unique check (path ~ '^[0-9a-f-]{36}\.jpg$'),
  caption text not null default '' check (char_length(caption) <= 80),
  created_at timestamptz not null default now()
);
alter table public.photos enable row level security;
revoke all on public.photos from anon, authenticated;
grant select on public.photos to anon, authenticated;
grant insert (path, caption), delete on public.photos to authenticated;
create policy "Everyone sees photos" on public.photos for select to anon, authenticated using (true);
create policy "Admins add photos" on public.photos for insert to authenticated with check ((select private.is_admin()));
create policy "Admins remove photos" on public.photos for delete to authenticated using ((select private.is_admin()));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('gallery', 'gallery', true, 1048576, array['image/jpeg']);
create policy "Admins add photo files" on storage.objects for insert to authenticated
  with check (bucket_id = 'gallery' and (select private.is_admin()));
create policy "Admins see photo files" on storage.objects for select to authenticated
  using (bucket_id = 'gallery' and (select private.is_admin()));
create policy "Admins remove photo files" on storage.objects for delete to authenticated
  using (bucket_id = 'gallery' and (select private.is_admin()));

commit;
