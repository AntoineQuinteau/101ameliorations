-- Tests for the transmission log and transmit_reports() (spec §3, §4, §5,
-- §6.6, §9 step 11): who may transmit, the 30-day reminder rule, all or
-- nothing, `transmitted` reachable only through a transmission, and the
-- recipient never readable by an anonymous visitor or a plain user. Run with
-- `npx supabase test db`.
--
-- Self-contained (passes with `--no-seed`). UUID range 66666666-..., disjoint
-- from the other test files and the seed.
begin;
select plan(34);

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
  ('66666666-0000-4000-8000-000000000001', 'transmission-test-user@101ameliorations.test'),
  ('66666666-0000-4000-8000-000000000002', 'transmission-test-moderator@101ameliorations.test'),
  ('66666666-0000-4000-8000-000000000003', 'transmission-test-authority@101ameliorations.test'),
  ('66666666-0000-4000-8000-000000000004', 'transmission-test-admin@101ameliorations.test')
) as u (id, email);

set local role postgres;
alter table public.profiles disable trigger profiles_guard_role;
update public.profiles set role = 'moderator'
 where id = '66666666-0000-4000-8000-000000000002';
update public.profiles set role = 'authority'
 where id = '66666666-0000-4000-8000-000000000003';
update public.profiles set role = 'admin'
 where id = '66666666-0000-4000-8000-000000000004';
alter table public.profiles enable trigger profiles_guard_role;

-- 01-02: new (first transmission).
-- 03:    new (transmitted with the reminder of 01).
-- 04:    acknowledged (cannot be transmitted).
-- 05:    new (refused batch with 04: must stay new).
-- 06:    new (admin transmission).
-- All in Bayonne, for the recipient suggestions.
insert into public.reports (id, author_id, location, category, importance, title, status)
select r.id::uuid, '66666666-0000-4000-8000-000000000001',
       extensions.st_setsrid(extensions.st_makepoint(-1.4748, 43.4929), 4326)::extensions.geography,
       'category_1', 'medium', r.title, r.status::public.report_status
from (values
  ('66666666-1111-4000-8000-000000000001', 'Transmission report 01', 'new'),
  ('66666666-1111-4000-8000-000000000002', 'Transmission report 02', 'new'),
  ('66666666-1111-4000-8000-000000000003', 'Transmission report 03', 'new'),
  ('66666666-1111-4000-8000-000000000004', 'Transmission report 04', 'acknowledged'),
  ('66666666-1111-4000-8000-000000000005', 'Transmission report 05', 'new'),
  ('66666666-1111-4000-8000-000000000006', 'Transmission report 06', 'new')
) as r (id, title, status);

-- Grants ---------------------------------------------------------------------
select ok(
  not has_function_privilege('anon', 'public.transmit_reports(uuid[], text, text)', 'EXECUTE'),
  '1. anon cannot execute transmit_reports'
);
select ok(
  not has_function_privilege('anon', 'public.transmission_recipients(text)', 'EXECUTE'),
  '2. anon cannot execute transmission_recipients'
);

-- Plain user -----------------------------------------------------------------
select set_config('request.jwt.claims',
  '{"sub":"66666666-0000-4000-8000-000000000001","role":"authenticated"}', true);
set local role authenticated;

select throws_ok(
  $$ select * from transmit_reports(array['66666666-1111-4000-8000-000000000001']::uuid[], 'Mairie de Bayonne', null) $$,
  null, null,
  '3. a user cannot transmit reports'
);
select throws_ok(
  $$ insert into public.transmission_batches (created_by, recipient)
     values ('66666666-0000-4000-8000-000000000001', 'Mairie de Bayonne') $$,
  null, null,
  '4. a user cannot write a transmission batch directly'
);
select throws_ok(
  $$ insert into public.report_transmissions (report_id, is_reminder)
     values ('66666666-1111-4000-8000-000000000001', false) $$,
  null, null,
  '5. a user cannot write a report transmission directly'
);

-- Authority ------------------------------------------------------------------
select set_config('request.jwt.claims',
  '{"sub":"66666666-0000-4000-8000-000000000003","role":"authenticated"}', true);
set local role authenticated;

select throws_ok(
  $$ select * from transmit_reports(array['66666666-1111-4000-8000-000000000001']::uuid[], 'Mairie de Bayonne', null) $$,
  null, null,
  '6. an authority cannot transmit reports'
);

-- Moderator ------------------------------------------------------------------
select set_config('request.jwt.claims',
  '{"sub":"66666666-0000-4000-8000-000000000002","role":"authenticated"}', true);
set local role authenticated;

select throws_ok(
  $$ select change_report_status('66666666-1111-4000-8000-000000000001', 'transmitted', null) $$,
  null, null,
  '7. a moderator cannot move a report to transmitted outside a transmission'
);
select throws_ok(
  $$ select * from transmit_reports(array['66666666-1111-4000-8000-000000000001']::uuid[], '  ', null) $$,
  null, null,
  '8. a blank recipient is refused'
);
select throws_ok(
  $$ select * from transmit_reports(array['66666666-1111-4000-8000-000000000001']::uuid[], 'Mairie', repeat('x', 501)) $$,
  null, null,
  '9. a note over 500 characters is refused'
);
select throws_ok(
  $$ select * from transmit_reports(array[]::uuid[], 'Mairie de Bayonne', null) $$,
  null, null,
  '10. an empty transmission is refused'
);
select throws_ok(
  $$ select * from transmit_reports(array[
       '66666666-1111-4000-8000-000000000001',
       '66666666-1111-4000-8000-000000000001'
     ]::uuid[], 'Mairie de Bayonne', null) $$,
  null, null,
  '11. a transmission listing a report twice is refused'
);
select throws_ok(
  $$ select * from transmit_reports(array[
       '66666666-1111-4000-8000-000000000001',
       '66666666-ffff-4000-8000-000000000000'
     ]::uuid[], 'Mairie de Bayonne', null) $$,
  null, null,
  '12. a transmission naming an unknown report is refused'
);
select throws_ok(
  $$ select * from transmit_reports(array[
       '66666666-1111-4000-8000-000000000005',
       '66666666-1111-4000-8000-000000000004'
     ]::uuid[], 'Mairie de Bayonne', null) $$,
  null, null,
  '13. a transmission that includes an acknowledged report is refused'
);
select is(
  (select status from public.reports where id = '66666666-1111-4000-8000-000000000005'),
  'new'::public.report_status,
  '14. all or nothing: the new report of the refused transmission is still new'
);
select is(
  (select count(*)::int from public.transmission_batches),
  0,
  '15. all or nothing: a refused transmission leaves no batch'
);

select results_eq(
  $$ select transmitted_count, reminder_count from transmit_reports(array[
       '66666666-1111-4000-8000-000000000001',
       '66666666-1111-4000-8000-000000000002'
     ]::uuid[], '  Mairie de Bayonne  ', 'Envoi du 30/12') $$,
  $$ values (2, 0) $$,
  '16. a moderator transmits two new reports: two transmitted, no reminder'
);
select is(
  (select count(*)::int from public.reports
    where id in ('66666666-1111-4000-8000-000000000001', '66666666-1111-4000-8000-000000000002')
      and status = 'transmitted'),
  2,
  '17. both reports are now transmitted'
);
select is(
  (select count(*)::int from public.status_changes
    where report_id in ('66666666-1111-4000-8000-000000000001', '66666666-1111-4000-8000-000000000002')
      and from_status = 'new' and to_status = 'transmitted' and note is null
      and changed_by = '66666666-0000-4000-8000-000000000002'),
  2,
  '18. each gets its history row, without the batch note (staff only)'
);
select is(
  (select recipient || ' / ' || note || ' / ' || channel from public.transmission_batches),
  'Mairie de Bayonne / Envoi du 30/12 / manual_csv',
  '19. the batch keeps the trimmed recipient, the note and the channel'
);
select is(
  (select count(*)::int from public.report_transmissions
    where report_id in ('66666666-1111-4000-8000-000000000001', '66666666-1111-4000-8000-000000000002')
      and not is_reminder and batch_id is not null),
  2,
  '20. one first transmission row per report, linked to the batch'
);
select throws_ok(
  $$ select * from transmit_reports(array['66666666-1111-4000-8000-000000000001']::uuid[], 'Mairie de Bayonne', null) $$,
  null, null,
  '21. a reminder sooner than 30 days after the last transmission is refused'
);

-- 01's transmission, 31 days ago: a reminder is now allowed.
reset role;
update public.report_transmissions set transmitted_at = now() - interval '31 days'
 where report_id = '66666666-1111-4000-8000-000000000001';
update public.transmission_batches set created_at = now() - interval '31 days';
select set_config('request.jwt.claims',
  '{"sub":"66666666-0000-4000-8000-000000000002","role":"authenticated"}', true);
set local role authenticated;

select results_eq(
  $$ select transmitted_count, reminder_count from transmit_reports(array[
       '66666666-1111-4000-8000-000000000001',
       '66666666-1111-4000-8000-000000000003'
     ]::uuid[], 'Mairie de Bayonne - voirie', null) $$,
  $$ values (1, 1) $$,
  '22. 31 days later: one new report transmitted, one reminder'
);
select is(
  (select count(*)::int from public.report_transmissions
    where report_id = '66666666-1111-4000-8000-000000000001' and is_reminder),
  1,
  '23. the reminder is logged as such'
);
select is(
  (select count(*)::int from public.status_changes
    where report_id = '66666666-1111-4000-8000-000000000001'),
  1,
  '24. a reminder is not a status change'
);
select results_eq(
  $$ select recipient from transmission_recipients(
       (select insee_code from public.reports where id = '66666666-1111-4000-8000-000000000001')) $$,
  $$ values ('Mairie de Bayonne - voirie'), ('Mairie de Bayonne') $$,
  '25. the recipients used for the commune, most recent first'
);

-- Admin ----------------------------------------------------------------------
select set_config('request.jwt.claims',
  '{"sub":"66666666-0000-4000-8000-000000000004","role":"authenticated"}', true);
set local role authenticated;

select results_eq(
  $$ select transmitted_count, reminder_count from transmit_reports(
       array['66666666-1111-4000-8000-000000000006']::uuid[], 'CAPB', null) $$,
  $$ values (1, 0) $$,
  '26. an admin can transmit reports'
);

-- Reads ----------------------------------------------------------------------
select set_config('request.jwt.claims',
  '{"sub":"66666666-0000-4000-8000-000000000003","role":"authenticated"}', true);
set local role authenticated;
select is(
  (select count(*)::int from public.transmission_batches),
  3,
  '27. an authority can read the batches (spec §5)'
);

select set_config('request.jwt.claims',
  '{"sub":"66666666-0000-4000-8000-000000000001","role":"authenticated"}', true);
set local role authenticated;
select is(
  (select count(*)::int from public.transmission_batches),
  0,
  '28. a user cannot read any batch (nor its recipient)'
);
select is(
  (select count(*)::int from public.report_transmissions
    where report_id::text like '66666666-%'),
  5,
  '29. a user can read the transmission dates'
);
select is_empty(
  $$ update public.report_transmissions set is_reminder = true
      where report_id = '66666666-1111-4000-8000-000000000002' returning id $$,
  '30. a user cannot update a transmission'
);

select set_config('request.jwt.claims', null, true);
set local role anon;
select is(
  (select count(*)::int from public.transmission_batches),
  0,
  '31. an anonymous visitor cannot read any batch (nor its recipient)'
);
select is(
  (select count(*)::int from public.report_transmissions
    where report_id::text like '66666666-%'),
  5,
  '32. an anonymous visitor can read the transmission dates'
);
select hasnt_column('public', 'report_transmissions', 'recipient',
  '33. the public log carries no recipient');

-- Moderator cannot delete either.
select set_config('request.jwt.claims',
  '{"sub":"66666666-0000-4000-8000-000000000002","role":"authenticated"}', true);
set local role authenticated;
select is_empty(
  $$ delete from public.transmission_batches returning id $$,
  '34. no one can delete a batch through RLS, not even a moderator'
);

select * from finish();
rollback;
