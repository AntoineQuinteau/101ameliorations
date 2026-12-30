-- Tests for change_reports_status(), the batch status change of /admin's
-- selection (spec §4, §6.6, §9 step 10): all or nothing, and every
-- transition a role may not make refused, for each role. Run with
-- `npx supabase test db`.
--
-- Self-contained (passes with `--no-seed`). UUID range 55555555-..., disjoint
-- from the other test files and the seed.
begin;
select plan(30);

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
  ('55555555-0000-4000-8000-000000000001', 'batch-test-user@101ameliorations.test'),
  ('55555555-0000-4000-8000-000000000002', 'batch-test-moderator@101ameliorations.test'),
  ('55555555-0000-4000-8000-000000000003', 'batch-test-authority@101ameliorations.test'),
  ('55555555-0000-4000-8000-000000000004', 'batch-test-admin@101ameliorations.test')
) as u (id, email);

set local role postgres;
alter table public.profiles disable trigger profiles_guard_role;
update public.profiles set role = 'moderator'
 where id = '55555555-0000-4000-8000-000000000002';
update public.profiles set role = 'authority'
 where id = '55555555-0000-4000-8000-000000000003';
update public.profiles set role = 'admin'
 where id = '55555555-0000-4000-8000-000000000004';
alter table public.profiles enable trigger profiles_guard_role;

-- 01-03: new (moderator batch to rejected).
-- 04:    acknowledged (mixed into a moderator batch: forbidden for a moderator).
-- 10:    transmitted (authority batch to acknowledged).
-- 05-06: new (authority batch to acknowledged).
-- 07:    new (admin batch, with 08).
-- 08:    in_progress (admin batch to resolved, with 07: new -> resolved is forbidden).
-- 09:    in_progress (admin batch to resolved, alone).
insert into public.reports (id, author_id, location, category, importance, title, status)
select r.id::uuid, '55555555-0000-4000-8000-000000000001',
       extensions.st_setsrid(extensions.st_makepoint(-1.47, 43.49), 4326)::extensions.geography,
       'category_1', 'medium', r.title, r.status::public.report_status
from (values
  ('55555555-1111-4000-8000-000000000001', 'Batch report 01', 'new'),
  ('55555555-1111-4000-8000-000000000002', 'Batch report 02', 'new'),
  ('55555555-1111-4000-8000-000000000003', 'Batch report 03', 'new'),
  ('55555555-1111-4000-8000-000000000004', 'Batch report 04', 'acknowledged'),
  ('55555555-1111-4000-8000-000000000005', 'Batch report 05', 'new'),
  ('55555555-1111-4000-8000-000000000006', 'Batch report 06', 'new'),
  ('55555555-1111-4000-8000-000000000007', 'Batch report 07', 'new'),
  ('55555555-1111-4000-8000-000000000008', 'Batch report 08', 'in_progress'),
  ('55555555-1111-4000-8000-000000000009', 'Batch report 09', 'in_progress'),
  ('55555555-1111-4000-8000-000000000010', 'Batch report 10', 'transmitted')
) as r (id, title, status);

-- Grants ---------------------------------------------------------------------
select ok(
  not has_function_privilege('anon',
    'public.change_reports_status(uuid[], public.report_status, text)', 'EXECUTE'),
  '1. anon cannot execute change_reports_status'
);
select ok(
  has_function_privilege('authenticated',
    'public.change_reports_status(uuid[], public.report_status, text)', 'EXECUTE'),
  '2. authenticated can execute change_reports_status (roles are checked per report)'
);

-- Plain user -----------------------------------------------------------------
select set_config('request.jwt.claims',
  '{"sub":"55555555-0000-4000-8000-000000000001","role":"authenticated"}', true);
set local role authenticated;

select throws_ok(
  $$ select change_reports_status(array['55555555-1111-4000-8000-000000000001']::uuid[], 'rejected', null) $$,
  null, null,
  '3. a user cannot reject reports by batch'
);
select throws_ok(
  $$ select change_reports_status(array['55555555-1111-4000-8000-000000000001']::uuid[], 'acknowledged', null) $$,
  null, null,
  '4. a user cannot acknowledge reports by batch'
);

-- Moderator ------------------------------------------------------------------
select set_config('request.jwt.claims',
  '{"sub":"55555555-0000-4000-8000-000000000002","role":"authenticated"}', true);
set local role authenticated;

select throws_ok(
  $$ select change_reports_status(array[
       '55555555-1111-4000-8000-000000000001',
       '55555555-1111-4000-8000-000000000004'
     ]::uuid[], 'new', null) $$,
  null, null,
  '5. a batch with one forbidden transition (new -> new) is refused'
);
select throws_ok(
  $$ select change_reports_status(array[
       '55555555-1111-4000-8000-000000000001',
       '55555555-1111-4000-8000-000000000002',
       '55555555-1111-4000-8000-000000000004'
     ]::uuid[], 'rejected', null) $$,
  null, null,
  '6. a moderator batch that includes an acknowledged report is refused'
);
select is(
  (select count(*)::int from public.reports
    where id in ('55555555-1111-4000-8000-000000000001',
                 '55555555-1111-4000-8000-000000000002')
      and status = 'new'),
  2,
  '7. all or nothing: the allowed reports of a refused batch are unchanged'
);
select is(
  (select count(*)::int from public.status_changes
    where report_id::text like '55555555-%'),
  0,
  '8. all or nothing: a refused batch leaves no history row'
);
select throws_ok(
  $$ select change_reports_status(array['55555555-1111-4000-8000-000000000001']::uuid[], 'acknowledged', null) $$,
  null, null,
  '9. a moderator cannot acknowledge by batch (authority transition)'
);
select throws_ok(
  $$ select change_reports_status(array[
       '55555555-1111-4000-8000-000000000001',
       '55555555-ffff-4000-8000-000000000000'
     ]::uuid[], 'rejected', null) $$,
  null, null,
  '10. a batch naming an unknown report is refused'
);
select throws_ok(
  $$ select change_reports_status(array[]::uuid[], 'rejected', null) $$,
  null, null,
  '11. an empty batch is refused'
);
select throws_ok(
  $$ select change_reports_status(null, 'rejected', null) $$,
  null, null,
  '12. a null batch is refused'
);
select throws_ok(
  $$ select change_reports_status(array[
       '55555555-1111-4000-8000-000000000001',
       '55555555-1111-4000-8000-000000000001'
     ]::uuid[], 'rejected', null) $$,
  null, null,
  '13. a batch listing a report twice is refused'
);
select throws_ok(
  $$ select change_reports_status(array['55555555-1111-4000-8000-000000000001', null]::uuid[], 'rejected', null) $$,
  null, null,
  '14. a batch with a null report is refused'
);
select throws_ok(
  $$ select change_reports_status(
       (select array_agg(gen_random_uuid()) from generate_series(1, 1001)),
       'rejected', null) $$,
  null, null,
  '15. a batch of more than 1000 reports is refused'
);
select throws_ok(
  $$ select change_reports_status(array['55555555-1111-4000-8000-000000000001']::uuid[], 'rejected', repeat('x', 501)) $$,
  null, null,
  '16. a note over 500 characters is refused'
);
select is(
  change_reports_status(array[
    '55555555-1111-4000-8000-000000000001',
    '55555555-1111-4000-8000-000000000002',
    '55555555-1111-4000-8000-000000000003'
  ]::uuid[], 'rejected', ' Hors perimetre '),
  3,
  '17. a moderator can reject three new reports by batch, and gets the count back'
);
select is(
  (select count(*)::int from public.reports
    where id in ('55555555-1111-4000-8000-000000000001',
                 '55555555-1111-4000-8000-000000000002',
                 '55555555-1111-4000-8000-000000000003')
      and status = 'rejected'),
  3,
  '18. the three reports are now rejected'
);
select is(
  (select count(*)::int from public.status_changes
    where report_id in ('55555555-1111-4000-8000-000000000001',
                        '55555555-1111-4000-8000-000000000002',
                        '55555555-1111-4000-8000-000000000003')
      and from_status = 'new' and to_status = 'rejected'
      and changed_by = '55555555-0000-4000-8000-000000000002'
      and note = 'Hors perimetre'),
  3,
  '19. one history row per report, with the actor and the trimmed common note'
);
select throws_ok(
  $$ select change_reports_status(array['55555555-1111-4000-8000-000000000005']::uuid[], 'transmitted', null) $$,
  null, null,
  '20. a moderator cannot move reports to transmitted by batch (only transmit_reports can)'
);

-- Authority ------------------------------------------------------------------
select set_config('request.jwt.claims',
  '{"sub":"55555555-0000-4000-8000-000000000003","role":"authenticated"}', true);
set local role authenticated;

select throws_ok(
  $$ select change_reports_status(array['55555555-1111-4000-8000-000000000005']::uuid[], 'rejected', null) $$,
  null, null,
  '21. an authority cannot reject by batch (moderator transition)'
);
select throws_ok(
  $$ select change_reports_status(array['55555555-1111-4000-8000-000000000005']::uuid[], 'transmitted', null) $$,
  null, null,
  '22. an authority cannot transmit by batch (moderator transition)'
);
select throws_ok(
  $$ select change_reports_status(array[
       '55555555-1111-4000-8000-000000000005',
       '55555555-1111-4000-8000-000000000008'
     ]::uuid[], 'acknowledged', null) $$,
  null, null,
  '23. an authority batch that includes an in_progress report is refused (in_progress -> acknowledged)'
);
select is(
  change_reports_status(array[
    '55555555-1111-4000-8000-000000000005',
    '55555555-1111-4000-8000-000000000006',
    '55555555-1111-4000-8000-000000000010'
  ]::uuid[], 'acknowledged', null),
  3,
  '24. an authority can acknowledge new and transmitted reports by batch'
);
select is(
  (select count(*)::int from public.status_changes
    where report_id in ('55555555-1111-4000-8000-000000000005',
                        '55555555-1111-4000-8000-000000000006',
                        '55555555-1111-4000-8000-000000000010')
      and to_status = 'acknowledged' and note is null),
  3,
  '25. without a note, each history row has a null note'
);

-- Admin ----------------------------------------------------------------------
select set_config('request.jwt.claims',
  '{"sub":"55555555-0000-4000-8000-000000000004","role":"authenticated"}', true);
set local role authenticated;

select throws_ok(
  $$ select change_reports_status(array[
       '55555555-1111-4000-8000-000000000007',
       '55555555-1111-4000-8000-000000000008'
     ]::uuid[], 'resolved', null) $$,
  null, null,
  '26. an admin batch with a forbidden transition (new -> resolved) is refused'
);
select is(
  (select status from public.reports where id = '55555555-1111-4000-8000-000000000008'),
  'in_progress'::public.report_status,
  '27. all or nothing: the allowed report of the refused admin batch is unchanged'
);
select is(
  change_reports_status(array['55555555-1111-4000-8000-000000000009']::uuid[], 'resolved', null),
  1,
  '28. an admin can resolve by batch'
);
select isnt(
  (select resolved_at from public.reports where id = '55555555-1111-4000-8000-000000000009'),
  null,
  '29. a batch resolution sets resolved_at, like a single one'
);
select is(
  change_reports_status(array['55555555-1111-4000-8000-000000000007']::uuid[], 'rejected', null),
  1,
  '30. an admin can make a moderator transition by batch'
);

select * from finish();
rollback;
