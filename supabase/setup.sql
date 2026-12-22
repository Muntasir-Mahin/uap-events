-- UAP Events: database setup. Paste all of this into Supabase > SQL Editor and press Run, once.
-- Students can read published events only. Everything else goes through the checked functions below.
begin;

create schema private;
grant usage on schema private to anon, authenticated;

-- Tables ---------------------------------------------------------------

create table public.events (
  id uuid primary key,
  status text not null default 'pending' check (status in ('pending', 'approved', 'changes', 'rejected', 'cancelled')),
  title text not null check (char_length(title) between 1 and 90),
  dept text not null check (dept in ('cse', 'eee', 'civil', 'arch', 'pharmacy', 'law', 'english', 'bba')),
  organiser text not null check (char_length(organiser) between 1 and 80),
  venue text not null check (venue in ('Auditorium', 'Plaza')),
  date date not null,
  start_time time not null,
  end_time time not null,
  about text not null check (char_length(about) between 1 and 600),
  speaker text not null default '' check (char_length(speaker) <= 120),
  audience text not null check (audience in ('Everyone at UAP', 'This department only', 'Open to the public')),
  poster_path text not null,
  note text not null default '' check (char_length(note) <= 300),
  check (end_time > start_time)
);
create index on public.events (date);

-- Never readable by students: contacts, proof and the private link.
create table public.event_requests (
  event_id uuid primary key references public.events on delete cascade,
  token uuid not null unique default gen_random_uuid(),
  contact_name text not null check (char_length(contact_name) between 1 and 80),
  contact_email text not null check (char_length(contact_email) <= 200 and contact_email ~ '^[^\s@]+@[^\s@]+\.[^\s@]+$'),
  faculty text not null check (char_length(faculty) between 1 and 120),
  proof_path text not null,
  submitted_at timestamptz not null default now()
);

create table public.admins (user_id uuid primary key references auth.users on delete cascade);

-- One upload pass per request: allows one poster and one proof, for one hour.
create table private.uploads (
  id uuid primary key default gen_random_uuid(),
  ip text,
  used boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.events enable row level security;
alter table public.event_requests enable row level security;
alter table public.admins enable row level security;
alter table private.uploads enable row level security;

revoke all on public.events, public.event_requests, public.admins from anon, authenticated;
grant select on public.events to anon, authenticated;
grant select on public.event_requests to authenticated;

-- Who can read what ----------------------------------------------------

create function private.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.admins where user_id = auth.uid())
$$;

create policy "Everyone reads published events" on public.events for select to anon, authenticated
  using (status in ('approved', 'cancelled'));
create policy "Admins read all events" on public.events for select to authenticated
  using ((select private.is_admin()));
create policy "Admins read requests" on public.event_requests for select to authenticated
  using ((select private.is_admin()));

-- Files ----------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('posters', 'posters', true, 1048576, array['image/jpeg']),
  ('proofs', 'proofs', false, 5242880, array['image/jpeg', 'application/pdf']);

create function private.can_upload(bucket text, path text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from private.uploads u
    where not u.used and u.created_at > now() - interval '1 hour'
      and ((bucket = 'posters' and path = u.id || '/poster.jpg')
        or (bucket = 'proofs' and path in (u.id || '/proof.jpg', u.id || '/proof.pdf')))
  )
$$;

create policy "Upload with a pass" on storage.objects for insert to anon, authenticated
  with check (bucket_id in ('posters', 'proofs') and private.can_upload(bucket_id, name));
create policy "Admins read proof" on storage.objects for select to authenticated
  using (bucket_id = 'proofs' and (select private.is_admin()));

-- Helpers --------------------------------------------------------------

-- Check the details and return them as an events row. Table rules above check lengths and choices.
create function private.read_details(d jsonb) returns public.events
language plpgsql stable set search_path = '' as $$
declare
  r public.events;
  campus timestamp := now() at time zone 'Asia/Dhaka';
begin
  r.title := btrim(d->>'title'); r.dept := d->>'dept'; r.organiser := btrim(d->>'organiser');
  r.venue := d->>'venue'; r.date := (d->>'date')::date;
  r.start_time := (d->>'start')::time; r.end_time := (d->>'end')::time;
  r.about := btrim(d->>'about'); r.speaker := btrim(coalesce(d->>'speaker', '')); r.audience := d->>'audience';
  if r.date + r.end_time <= campus then raise exception 'This date or time has passed.'; end if;
  if r.date > campus::date + 365 then raise exception 'Choose a date within one year.'; end if;
  return r;
end $$;

-- Use up a pass and return the path of the uploaded file, or null if that file was not sent.
create function private.find_file(bucket text, pass uuid) returns text
language sql stable security definer set search_path = '' as $$
  select name from storage.objects where bucket_id = bucket
    and name in (pass || '/poster.jpg', pass || '/proof.jpg', pass || '/proof.pdf')
  order by created_at desc limit 1
$$;
create function private.use_pass(pass uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update private.uploads set used = true where id = pass and not used and created_at > now() - interval '1 hour';
  if not found then raise exception 'The upload expired. Send the form again.'; end if;
end $$;

-- Save new details for an existing event, with new files if a pass is given.
create function private.save_details(event uuid, d jsonb, pass uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare r public.events := private.read_details(d);
begin
  if pass is not null then perform private.use_pass(pass); end if;
  update public.events set title = r.title, dept = r.dept, organiser = r.organiser, venue = r.venue,
    date = r.date, start_time = r.start_time, end_time = r.end_time, about = r.about, speaker = r.speaker,
    audience = r.audience, poster_path = coalesce(private.find_file('posters', pass), poster_path)
    where id = event;
  update public.event_requests set contact_name = btrim(d->>'contactName'), contact_email = btrim(d->>'contactEmail'),
    faculty = btrim(d->>'faculty'), proof_path = coalesce(private.find_file('proofs', pass), proof_path)
    where event_id = event;
end $$;

-- Functions the site calls ---------------------------------------------

create function public.start_upload() returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare
  h json := nullif(current_setting('request.headers', true), '')::json;
  caller text := coalesce(h->>'cf-connecting-ip', btrim(split_part(h->>'x-forwarded-for', ',', 1)));
  pass uuid;
begin
  perform pg_advisory_xact_lock(4021);
  update private.uploads set ip = null where ip is not null and created_at < now() - interval '1 day';
  -- The limit per address is generous because everyone on campus Wi-Fi may share one.
  if (select count(*) from private.uploads where ip = caller and created_at > now() - interval '1 hour') >= 20
    or (select count(*) from private.uploads where created_at > now() - interval '1 day') >= 80
  then raise exception 'Too many requests right now. Try again later.'; end if;
  insert into private.uploads (ip) values (caller) returning id into pass;
  return pass;
end $$;

create function public.submit_event(pass uuid, details jsonb) returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare
  r public.events := private.read_details(details);
  link uuid;
begin
  perform private.use_pass(pass);
  r.id := pass; r.status := 'pending'; r.note := '';
  r.poster_path := private.find_file('posters', pass);
  if r.poster_path is null then raise exception 'The poster did not arrive. Send the form again.'; end if;
  if private.find_file('proofs', pass) is null then raise exception 'The proof did not arrive. Send the form again.'; end if;
  insert into public.events select r.*;
  insert into public.event_requests (event_id, contact_name, contact_email, faculty, proof_path)
    values (pass, btrim(details->>'contactName'), btrim(details->>'contactEmail'), btrim(details->>'faculty'), private.find_file('proofs', pass))
    returning token into link;
  return link;
end $$;

-- The organiser's private page. Whoever holds the link can see their own request, nothing else.
create function public.get_request(link uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select to_jsonb(e) || to_jsonb(q) from public.event_requests q join public.events e on e.id = q.event_id where q.token = link
$$;

create function public.resubmit_event(link uuid, details jsonb, pass uuid default null) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare event uuid;
begin
  update public.events e set status = 'pending', note = '' from public.event_requests q
    where q.event_id = e.id and q.token = link and e.status = 'changes' returning e.id into event;
  if event is null then raise exception 'This request can no longer be edited.'; end if;
  perform private.save_details(event, details, pass);
  update public.event_requests set submitted_at = now() where event_id = event;
end $$;

create function public.am_i_admin() returns boolean
language sql stable security definer set search_path = '' as $$ select private.is_admin() $$;

create function public.decide_event(event uuid, decision text, reason text default '') returns void
language plpgsql volatile security definer set search_path = '' as $$
declare needs_reason boolean := decision in ('changes', 'rejected', 'cancelled');
begin
  if not private.is_admin() then raise exception 'Only admins can do this.'; end if;
  if needs_reason and btrim(coalesce(reason, '')) = '' then raise exception 'Write a reason first.'; end if;
  update public.events set status = decision, note = case when needs_reason then btrim(reason) else '' end
    where id = event and (status, decision) in (
      ('pending', 'approved'), ('pending', 'changes'), ('pending', 'rejected'), ('changes', 'rejected'),
      ('approved', 'cancelled'), ('cancelled', 'approved'), ('rejected', 'pending'));
  if not found then raise exception 'This event was already changed. Check its new status.'; end if;
end $$;

create function public.edit_event(event uuid, details jsonb, pass uuid default null) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'Only admins can do this.'; end if;
  perform private.save_details(event, details, pass);
end $$;

-- Only the functions the site needs can be called from outside.
revoke execute on all functions in schema private from public, anon, authenticated;
grant execute on function private.is_admin(), private.can_upload(text, text) to anon, authenticated;
revoke execute on function public.start_upload(), public.submit_event(uuid, jsonb), public.get_request(uuid),
  public.resubmit_event(uuid, jsonb, uuid), public.am_i_admin(), public.decide_event(uuid, text, text), public.edit_event(uuid, jsonb, uuid) from public, anon, authenticated;
grant execute on function public.start_upload(), public.submit_event(uuid, jsonb), public.get_request(uuid),
  public.resubmit_event(uuid, jsonb, uuid), public.am_i_admin() to anon, authenticated;
grant execute on function public.decide_event(uuid, text, text), public.edit_event(uuid, jsonb, uuid) to authenticated;

commit;
