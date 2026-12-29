-- Tests for the `validated` status (spec §3): who may validate, dispute or
-- reopen a resolved report, that resolved_at survives validation, and that
-- the map treats a validated report like a resolved one. Run with
-- `npx supabase test db`.
--
-- Self-contained (passes with `--no-seed`). UUID range 44444444-..., disjoint
-- from the other test files and the seed.
begin;
select plan(17);

insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password,
  email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
  is_sso_user, is_anonymous, created_at, updated_at,
  confirmation_token, recovery_token, email_change, email_change_token_new
)
select '00000000-0000-0000-0000-000000000000', u.id::uuid, 'authenticated', 'authenticated',
       u.email, 'x', now(),
       '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb,
       false, false, now(), now(), '', '', '', ''
from (values
  ('44444444-0000-4000-8000-000000000001', 'validated-test-author@101ameliorations.test'),
  ('44444444-0000-4000-8000-000000000002', 'validated-test-moderator@101ameliorations.test'),
  ('44444444-0000-4000-8000-000000000003', 'validated-test-authority@101ameliorations.test')
) as u (id, email);

set local role postgres;
alter table public.profiles disable trigger profiles_guard_role;
update public.profiles set role = 'moderator'
 where id = '44444444-0000-4000-8000-000000000002';
update public.profiles set role = 'authority'
 where id = '44444444-0000-4000-8000-000000000003';
alter table public.profiles enable trigger profiles_guard_role;

-- 01: resolved -> validated -> resolved (moderator).
-- 02: resolved, disputed back to in_progress (moderator).
-- 03: validated, reopened to in_progress (moderator).
-- 04: validated, resolved 100 days ago: off the map.
-- 05: validated, resolved 10 days ago: on the map.
insert into public.reports (id, author_id, location, category, importance, title, status, resolved_at)
select r.id::uuid, '44444444-0000-4000-8000-000000000001',
       extensions.st_setsrid(extensions.st_makepoint(-1.47, 43.49), 4326)::extensions.geography,
       'category_1', 'medium', r.title, r.status::public.report_status, r.resolved_at
from (values
  ('44444444-1111-4000-8000-000000000001', 'Validated report 01', 'resolved',
   timestamptz '2026-01-10 12:00:00+00'),
  ('44444444-1111-4000-8000-000000000002', 'Validated report 02', 'resolved',
   timestamptz '2026-01-10 12:00:00+00'),
  ('44444444-1111-4000-8000-000000000003', 'Validated report 03', 'validated',
   timestamptz '2026-01-10 12:00:00+00'),
  ('44444444-1111-4000-8000-000000000004', 'Validated report 04', 'validated',
   now() - interval '100 days'),
  ('44444444-1111-4000-8000-000000000005', 'Validated report 05', 'validated',
   now() - interval '10 days')
) as r (id, title, status, resolved_at);

-- Plain user (the author) --------------------------------------------------
select set_config('request.jwt.claims',
  '{"sub":"44444444-0000-4000-8000-000000000001","role":"authenticated"}', true);
set local role authenticated;

select throws_ok(
  $$ select change_report_status('44444444-1111-4000-8000-000000000001', 'validated', null) $$,
  null, null,
  '1. a user cannot validate a resolved report'
);

-- Authority ----------------------------------------------------------------
select set_config('request.jwt.claims',
  '{"sub":"44444444-0000-4000-8000-000000000003","role":"authenticated"}', true);
set local role authenticated;

select throws_ok(
  $$ select change_report_status('44444444-1111-4000-8000-000000000001', 'validated', null) $$,
  null, null,
  '2. an authority cannot validate a resolved report'
);
select throws_ok(
  $$ select change_report_status('44444444-1111-4000-8000-000000000003', 'in_progress', null) $$,
  null, null,
  '3. an authority cannot reopen a validated report'
);
select throws_ok(
  $$ select change_report_status('44444444-1111-4000-8000-000000000003', 'resolved', null) $$,
  null, null,
  '4. an authority cannot move a validated report back to resolved'
);
select throws_ok(
  $$ select change_report_status('44444444-1111-4000-8000-000000000002', 'validated', null) $$,
  null, null,
  '5. an authority cannot validate any resolved report'
);

-- Moderator ----------------------------------------------------------------
select set_config('request.jwt.claims',
  '{"sub":"44444444-0000-4000-8000-000000000002","role":"authenticated"}', true);
set local role authenticated;

select lives_ok(
  $$ select change_report_status('44444444-1111-4000-8000-000000000001', 'validated', 'Travaux constates') $$,
  '6. a moderator can validate a resolved report'
);
select is(
  (select status from public.reports where id = '44444444-1111-4000-8000-000000000001'),
  'validated'::public.report_status,
  '7. the report is now validated'
);
select is(
  (select resolved_at from public.reports where id = '44444444-1111-4000-8000-000000000001'),
  timestamptz '2026-01-10 12:00:00+00',
  '8. validating keeps resolved_at'
);
select lives_ok(
  $$ select change_report_status('44444444-1111-4000-8000-000000000001', 'resolved', 'Erreur') $$,
  '9. a moderator can undo a validation (validated -> resolved)'
);
select is(
  (select resolved_at from public.reports where id = '44444444-1111-4000-8000-000000000001'),
  timestamptz '2026-01-10 12:00:00+00',
  '10. undoing a validation keeps resolved_at'
);
select lives_ok(
  $$ select change_report_status('44444444-1111-4000-8000-000000000002', 'in_progress', 'Pas corrige') $$,
  '11. a moderator can send a resolved report back to in_progress'
);
select is(
  (select resolved_at from public.reports where id = '44444444-1111-4000-8000-000000000002'),
  null,
  '12. sending a resolved report back clears resolved_at'
);
select lives_ok(
  $$ select change_report_status('44444444-1111-4000-8000-000000000003', 'in_progress', 'Revenu') $$,
  '13. a moderator can reopen a validated report'
);
select is(
  (select resolved_at from public.reports where id = '44444444-1111-4000-8000-000000000003'),
  null,
  '14. reopening a validated report clears resolved_at'
);
select is(
  (select count(*)::int from public.status_changes
    where report_id = '44444444-1111-4000-8000-000000000001'),
  2,
  '15. every validation step is recorded in status_changes'
);

-- Map ----------------------------------------------------------------------
select is(
  (select count(*)::int from public.reports_in_bbox(43.4, -1.6, 43.6, -1.4)
    where id = '44444444-1111-4000-8000-000000000004'),
  0,
  '16. a validated report resolved over 90 days ago is off the map'
);
select is(
  (select count(*)::int from public.reports_in_bbox(43.4, -1.6, 43.6, -1.4)
    where id = '44444444-1111-4000-8000-000000000005'),
  1,
  '17. a recently validated report is on the map'
);

select * from finish();
rollback;
