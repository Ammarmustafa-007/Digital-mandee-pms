-- One-time bootstrap for the first Admin.
-- 1) Supabase Dashboard → Authentication → Users → "Add user"
--    email: admin@digitalmandee.com, a STRONG password, tick "Auto confirm".
-- 2) Run this in the SQL editor:
insert into public.profiles (id, full_name, email, role, is_active)
select u.id, 'Digital Mandee Admin', u.email, 'admin', true
from auth.users u
where u.email = 'admin@digitalmandee.com'
on conflict (id) do update set role = 'admin', is_active = true;
-- After this, every other user is created from the app (Users → New user) via the admin-create-user Edge Function.
