-- Compatibility layer of the klash -> report rename
-- (20261219090000_rename_klash_to_report.sql): every old name the bundle
-- deployed before that migration uses must keep working, with the same RLS,
-- until supabase/deferred-migrations/drop_klash_compat.sql removes them.
-- Delete this file together with that layer.
--
-- Self-contained, in the 12121212-... UUID range (unused elsewhere).
begin;
select plan(15);

insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password,
  email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
  is_sso_user, is_anonymous, created_at, updated_at,
  confirmation_token, recovery_token, email_change, email_change_token_new
) values
  ('00000000-0000-0000-0000-000000000000',
   '12121212-0000-4000-8000-000000000001', 'authenticated', 'authenticated',
   'legacy-author@101ameliorations.test', 'x', now(),
   '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb,
   false, false, now(), now(), '', '', '', ''),
  ('00000000-0000-0000-0000-000000000000',
   '12121212-0000-4000-8000-000000000002', 'authenticated', 'authenticated',
   'legacy-other@101ameliorations.test', 'x', now(),
   '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb,
   false, false, now(), now(), '', '', '', ''),
  ('00000000-0000-0000-0000-000000000000',
   '12121212-0000-4000-8000-000000000003', 'authenticated', 'authenticated',
   'legacy-moderator@101ameliorations.test', 'x', now(),
   '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb,
   false, false, now(), now(), '', '', '', '');

set local role postgres;
alter table public.profiles disable trigger profiles_guard_role;
update public.profiles set role = 'moderator'
 where id = '12121212-0000-4000-8000-000000000003';
alter table public.profiles enable trigger profiles_guard_role;
reset role;

-- ---------- the author, through the old RPC and views ----------
select set_config('request.jwt.claims',
  '{"sub":"12121212-0000-4000-8000-000000000001","role":"authenticated"}', true);
set local role authenticated;

create temp table legacy_created on commit drop as
  select id from public.create_klash(
    43.4901, -1.4701, 'category_1', 'medium', 'Legacy report', 'Created via create_klash');
grant select on legacy_created to anon, authenticated;

select is(
  (select title from public.reports where id = (select id from legacy_created)),
  'Legacy report',
  'create_klash still creates a report'
);

select lives_ok(
  $$ update public.klashes set title = 'Legacy report, edited'
      where id = (select id from legacy_created) $$,
  'the author can still edit through the klashes view'
);
select is(
  (select title from public.reports where id = (select id from legacy_created)),
  'Legacy report, edited',
  'an edit through the klashes view reaches reports'
);

select lives_ok(
  $$ insert into public.klash_photos (klash_id, author_id, storage_path)
     select id, '12121212-0000-4000-8000-000000000001', id || '/legacy.jpg'
       from legacy_created $$,
  'the author can still add a photo row through the klash_photos view'
);
select is(
  (select count(*)::int from public.report_photos
    where report_id = (select id from legacy_created)),
  1,
  'a photo inserted with klash_id lands with the right report_id'
);

-- ---------- another user ----------
select set_config('request.jwt.claims',
  '{"sub":"12121212-0000-4000-8000-000000000002","role":"authenticated"}', true);

update public.klashes set title = 'Hijacked'
 where id = (select id from legacy_created);
select is(
  (select title from public.reports where id = (select id from legacy_created)),
  'Legacy report, edited',
  'RLS still applies through the klashes view: no edit of someone else''s report'
);

insert into public.comments (klash_id, author_id, body)
select id, '12121212-0000-4000-8000-000000000002', 'Legacy comment' from legacy_created;
select is(
  (select report_id from public.comments where body = 'Legacy comment'),
  (select id from legacy_created),
  'a comment inserted with klash_id only gets its report_id'
);
select is(
  (select count(*)::int from public.comments
    where klash_id = (select id from legacy_created)),
  1,
  'comments can still be filtered on klash_id'
);

insert into public.confirmations (klash_id, user_id)
select id, '12121212-0000-4000-8000-000000000002' from legacy_created;
select is(
  (select confirmations_count from public.reports where id = (select id from legacy_created)),
  1,
  'a confirmation inserted with klash_id counts on the report'
);
delete from public.confirmations
 where klash_id = (select id from legacy_created)
   and user_id = '12121212-0000-4000-8000-000000000002';
select is(
  (select confirmations_count from public.reports where id = (select id from legacy_created)),
  0,
  'a confirmation can still be withdrawn by klash_id'
);

-- ---------- an anonymous visitor ----------
select set_config('request.jwt.claims', '', true);
reset role;
set local role anon;

select is(
  (select count(*)::int from public.klashes_public where id = (select id from legacy_created)),
  1,
  'klashes_public still serves a report'
);

select ok(
  (select id from legacy_created) in (
    select id from public.klashes_in_bbox(43.48, -1.48, 43.50, -1.46)
    intersect
    select id from public.klashes_nearby(43.4901, -1.4701, 50)),
  'klashes_in_bbox and klashes_nearby still return reports'
);


-- ---------- the moderator ----------
reset role;
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub":"12121212-0000-4000-8000-000000000003","role":"authenticated"}', true);

select is(
  (select public.get_klash_author_contact((select id from legacy_created))),
  'legacy-author@101ameliorations.test',
  'get_klash_author_contact still answers a moderator'
);

select is(
  (select status::text from public.change_klash_status(
     (select id from legacy_created), 'rejected', 'legacy note')),
  'rejected',
  'change_klash_status still changes a status'
);
select is(
  (select klash_id from public.status_changes where note = 'legacy note'),
  (select id from legacy_created),
  'a status change written under the new name is readable by klash_id'
);

select * from finish();
rollback;
