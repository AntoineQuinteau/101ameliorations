-- Tests for the reports' short public number (spec §4 "Référence courte"):
-- attributed by the database in creation order, never written or rewritten
-- by a client, exposed with the original's number on reports_public. Run
-- with `npx supabase test db`.
--
-- Self-contained: creates its own auth.users fixture inside this
-- transaction (UUID range 33333333-..., disjoint from the other test files
-- and the seed), so it also passes against a database reset with
-- `--no-seed` (as CI does).
begin;
select plan(9);

insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password,
  email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
  is_sso_user, is_anonymous, created_at, updated_at,
  confirmation_token, recovery_token, email_change, email_change_token_new
) values
  ('00000000-0000-0000-0000-000000000000',
   '33333333-0000-4000-8000-000000000001', 'authenticated', 'authenticated',
   'report-number-author@101ameliorations.test', 'x', now(),
   '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb,
   false, false, now(), now(), '', '', '', '');

-- 1. The column is unique.
select col_is_unique('public', 'reports', 'number', 'reports.number is unique');

create temp table created (label text primary key, id uuid, number bigint) on commit drop;
grant select, insert on created to authenticated, anon;

select set_config('request.jwt.claims',
  '{"sub":"33333333-0000-4000-8000-000000000001","role":"authenticated"}', true);
set local role authenticated;

insert into created
select 'first', r.id, r.number
from public.create_report(43.49, -1.47, 'category_1', 'medium', 'Premier signalement numéroté', null) r;

insert into created
select 'second', r.id, r.number
from public.create_report(43.50, -1.46, 'category_2', 'medium', 'Second signalement numéroté', null) r;

-- 2-3. create_report hands back the number, and a later report gets a higher one.
select isnt(
  (select number from created where label = 'first'), null,
  'create_report returns the number attributed by the database'
);
select ok(
  (select number from created where label = 'second') > (select number from created where label = 'first'),
  'a report created later gets a higher number'
);

-- 4. The view exposes the same number.
select is(
  (select v.number from public.reports_public v join created c on c.id = v.id where c.label = 'first'),
  (select number from created where label = 'first'),
  'reports_public exposes the number'
);

-- 5. A client cannot choose the number of a report it creates.
select throws_ok(
  $$ insert into public.reports (author_id, location, category, title, number)
     values ('33333333-0000-4000-8000-000000000001',
             extensions.st_setsrid(extensions.st_makepoint(-1.45, 43.48), 4326)::extensions.geography,
             'category_3', 'Signalement au numéro choisi', 1) $$,
  '428C9',
  null,
  'a client cannot supply the number on insert'
);

-- 6. Nor set it to another value afterwards (the author can otherwise edit a `new` report).
select throws_ok(
  $$ update public.reports set number = 1
     where id = (select id from created where label = 'first') $$,
  '428C9',
  null,
  'a client cannot set the number of an existing report'
);

-- 7. Nor have it redrawn from the sequence.
select throws_ok(
  $$ update public.reports set number = default
     where id = (select id from created where label = 'first') $$,
  'report identity, counters and timestamps are maintained by the database',
  'a client cannot renumber a report from the sequence'
);

-- 8-9. duplicate_of_number carries the original's number, null when not a duplicate.
reset role;
update public.reports
set duplicate_of = (select id from created where label = 'first')
where id = (select id from created where label = 'second');
set local role anon;

select is(
  (select v.duplicate_of_number from public.reports_public v join created c on c.id = v.id where c.label = 'second'),
  (select number from created where label = 'first'),
  'reports_public exposes the number of the original of a duplicate'
);
select is(
  (select v.duplicate_of_number from public.reports_public v join created c on c.id = v.id where c.label = 'first'),
  null,
  'duplicate_of_number is null for a report that is not a duplicate'
);

select * from finish();
rollback;
