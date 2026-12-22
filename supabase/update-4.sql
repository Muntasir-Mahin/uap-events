-- UAP Events, update 4: events from central clubs, and events of the whole university (ceremonies, conferences, several departments).
-- Paste all of this into Supabase > SQL Editor and press Run, once. Events that are already saved are kept.
begin;

alter table public.events drop constraint events_dept_check;
alter table public.events add constraint events_dept_check
  check (dept in ('central', 'uap', 'cse', 'eee', 'civil', 'arch', 'pharmacy', 'law', 'english', 'bba'));

-- "This department only" makes no sense when no single department runs the event.
alter table public.events add constraint events_audience_fits_dept
  check (dept not in ('central', 'uap') or audience <> 'This department only');

commit;
