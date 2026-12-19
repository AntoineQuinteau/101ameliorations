-- Tests for report_communes() (20261219130000_report_communes.sql): the
-- communes that have at least one report, for /admin's commune filter.
-- Run with `npx supabase test db`.
--
-- Self-contained: the fixture communes are squares in the open sea off the
-- Landes coast (see report_admin_area_test.sql), so the test also passes
-- against a database where the real communes are loaded.
-- UUID range fefefefe-..., disjoint from the other tests and the seed.
begin;
select plan(6);

insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password,
  email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
  is_sso_user, is_anonymous, created_at, updated_at,
  confirmation_token, recovery_token, email_change, email_change_token_new
) values
  ('00000000-0000-0000-0000-000000000000',
   'fefefefe-0000-4000-8000-000000000001', 'authenticated', 'authenticated',
   'report-communes-test@101ameliorations.test', 'x', now(),
   '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb,
   false, false, now(), now(), '', '', '', '');

-- Aville has two reports, Bville one, Cville none.
insert into public.communes (insee_code, name, epci_siren, epci_name, cog_year, geom) values
  ('99101', 'Aville-sur-Test', null, null, 2026,
   extensions.st_multi(extensions.st_makeenvelope(-2.25, 43.90, -2.15, 44.00, 4326))),
  ('99102', 'Bville-sur-Test', null, null, 2026,
   extensions.st_multi(extensions.st_makeenvelope(-2.15, 43.90, -2.05, 44.00, 4326))),
  ('99103', 'Cville-sur-Test', null, null, 2026,
   extensions.st_multi(extensions.st_makeenvelope(-2.05, 43.90, -1.95, 44.00, 4326)));

select set_config('request.jwt.claims',
  '{"sub":"fefefefe-0000-4000-8000-000000000001","role":"authenticated"}', true);
set local role authenticated;

select public.create_report(43.95, -2.20, 'category_1', 'medium', 'Report A1', null);
select public.create_report(43.96, -2.20, 'category_1', 'medium', 'Report A2', null);
select public.create_report(43.95, -2.10, 'category_1', 'medium', 'Report B1', null);
-- Out at sea, far from every commune: no INSEE code, so not listed.
select public.create_report(43.95, -2.27, 'category_1', 'medium', 'Report au large', null);

select results_eq(
  $$ select insee_code, commune_name, reports_count
     from public.report_communes() where insee_code like '991%' $$,
  $$ values ('99101'::text, 'Aville-sur-Test'::text, 2::bigint),
            ('99102'::text, 'Bville-sur-Test'::text, 1::bigint) $$,
  'lists each commune with reports once, with its count, sorted by name'
);
select ok(
  not exists (select 1 from public.report_communes() where insee_code = '99103'),
  'a commune without reports is not listed'
);
select ok(
  not exists (select 1 from public.report_communes() where insee_code is null),
  'reports outside every commune are not listed'
);
reset role;

-- A rejected report is still a report on /admin, so it still counts there.
-- Same fixture technique as report_lifecycle_test.sql.
set local role postgres;
alter table public.profiles disable trigger profiles_guard_role;
update public.profiles set role = 'moderator'
 where id = 'fefefefe-0000-4000-8000-000000000001';
alter table public.profiles enable trigger profiles_guard_role;
select set_config('request.jwt.claims',
  '{"sub":"fefefefe-0000-4000-8000-000000000001","role":"authenticated"}', true);
set local role authenticated;
select public.change_report_status(
  (select id from public.reports where title = 'Report B1'), 'rejected', null);
reset role;

set local role anon;
select is(
  (select reports_count from public.report_communes() where insee_code = '99102'),
  1::bigint,
  'anon can call it, and every status counts'
);
reset role;

select ok(
  has_function_privilege('authenticated', 'public.report_communes()', 'EXECUTE'),
  'authenticated can execute report_communes'
);
select ok(
  has_function_privilege('anon', 'public.report_communes()', 'EXECUTE'),
  'anon can execute report_communes'
);

select * from finish();
rollback;
