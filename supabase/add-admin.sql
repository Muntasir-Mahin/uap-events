-- Make someone an admin.
-- First: Supabase > Authentication > Users > Add user (their email and a strong password).
-- Then: change the email below, paste this into the SQL Editor and press Run. It should show one row.
insert into public.admins (user_id)
select id from auth.users where email = 'CHANGE-ME@example.com'
returning user_id;

-- To remove an admin:
-- delete from public.admins where user_id = (select id from auth.users where email = 'CHANGE-ME@example.com');
