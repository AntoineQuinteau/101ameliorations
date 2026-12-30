-- Tests for the report address (20261230100000_report_address.sql): set by
-- create_report, filled by staff through fill_report_addresses, cleared when
-- the position moves, never written by a plain update.
-- Run with `npx supabase test db`. UUID range 66666666-..., disjoint from the
-- other tests and the seed.
begin;
select plan(20);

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
  ('66666666-0000-4000-8000-000000000001', 'address-test-user@101ameliorations.test'),
  ('66666666-0000-4000-8000-000000000002', 'address-test-moderator@101ameliorations.test'),
  ('66666666-0000-4000-8000-000000000003', 'address-test-authority@101ameliorations.test')
) as u (id, email);

set local role postgres;
alter table public.profiles disable trigger profiles_guard_role;
update public.profiles set role = 'moderator'
 where id = '66666666-0000-4000-8000-000000000002';
update public.profiles set role = 'authority'
 where id = '66666666-0000-4000-8000-000000000003';
alter table public.profiles enable trigger profiles_guard_role;

-- Two reports with no address yet, by the user.
insert into public.reports (id, author_id, location, category, importance, title)
values
  ('66666666-1000-4000-8000-000000000001', '66666666-0000-4000-8000-000000000001',
   'SRID=4326;POINT(-1.4746 43.4832)', 'category_1', 'medium', 'Address test 1'),
  ('66666666-1000-4000-8000-000000000002', '66666666-0000-4000-8000-000000000001',
   'SRID=4326;POINT(-1.5 43.5)', 'category_1', 'medium', 'Address test 2');

-- ---------- create_report stores the client's address ----------
select set_config('request.jwt.claims',
  '{"sub":"66666666-0000-4000-8000-000000000001","role":"authenticated"}', true);
set local role authenticated;

-- Created in their own statements: a query does not see the rows that a
-- function it calls inserts.
select lives_ok(
  $$ select public.create_report(43.48, -1.47, 'category_1', 'medium', 'Address created', null,
                                 address => '  7 Avenue Jean Rostand ');
     select public.create_report(43.481, -1.47, 'category_1', 'medium', 'Address created blank', null,
                                 address => '  ');
     select public.create_report(43.482, -1.47, 'category_1', 'medium', 'Address created without', null) $$,
  'create_report takes an optional address'
);
select is(
  (select address from public.reports where title = 'Address created'),
  '7 Avenue Jean Rostand',
  'create_report stores the trimmed address'
);
select is(
  (select address from public.reports where title = 'Address created blank'),
  '',
  'create_report stores a blank address as resolved, with no French address'
);
select is(
  (select address from public.reports_public where title = 'Address created'),
  '7 Avenue Jean Rostand',
  'reports_public exposes the address'
);
select is(
  (select count(*)::int from public.reports where title = 'Address created without' and address is null),
  1,
  'create_report still works without an address'
);

-- ---------- a plain update cannot write the address ----------
select throws_ok(
  $$ update public.reports set address = 'Fausse adresse'
      where id = '66666666-1000-4000-8000-000000000001' $$,
  'P0001', 'a report address is maintained by the database',
  'the author cannot write the address of their new report'
);
select throws_ok(
  $$ select public.fill_report_addresses(
       '[{"id":"66666666-1000-4000-8000-000000000001","lat":43.4832,"lng":-1.4746,"address":"x"}]') $$,
  'P0001', 'only a moderator or an admin can fill report addresses',
  'a user cannot fill addresses'
);
select throws_ok(
  $$ insert into public.reports (author_id, location, category, importance, title, address)
     values ('66666666-0000-4000-8000-000000000001', 'SRID=4326;POINT(-1.5 43.5)',
             'category_1', 'medium', 'Too long', repeat('a', 201)) $$,
  '23514', null,
  'an address is at most 200 characters'
);

-- ---------- authority: no fill ----------
select set_config('request.jwt.claims',
  '{"sub":"66666666-0000-4000-8000-000000000003","role":"authenticated"}', true);
select throws_ok(
  $$ select public.fill_report_addresses(
       '[{"id":"66666666-1000-4000-8000-000000000001","lat":43.4832,"lng":-1.4746,"address":"x"}]') $$,
  'P0001', 'only a moderator or an admin can fill report addresses',
  'an authority cannot fill addresses'
);

-- ---------- moderator: fill ----------
select set_config('request.jwt.claims',
  '{"sub":"66666666-0000-4000-8000-000000000002","role":"authenticated"}', true);

select throws_ok(
  $$ update public.reports set address = 'Fausse adresse'
      where id = '66666666-1000-4000-8000-000000000001' $$,
  'P0001', 'a report address is maintained by the database',
  'a moderator cannot write the address with a plain update'
);
select is(
  public.fill_report_addresses(
    '[{"id":"66666666-1000-4000-8000-000000000001","lat":43.4832,"lng":-1.4746,"address":"7 Avenue Jean Rostand"},
      {"id":"66666666-1000-4000-8000-000000000002","lat":43.6,"lng":-1.5,"address":"Ailleurs"}]'),
  1,
  'fill_report_addresses fills only the reports still at the geocoded point'
);
select is(
  (select address from public.reports where id = '66666666-1000-4000-8000-000000000001'),
  '7 Avenue Jean Rostand',
  'the filled address is stored'
);
select is(
  (select address from public.reports where id = '66666666-1000-4000-8000-000000000002'),
  null,
  'a report whose position differs from the geocoded point keeps null'
);
select is(
  public.fill_report_addresses(
    '[{"id":"66666666-1000-4000-8000-000000000001","lat":43.4832,"lng":-1.4746,"address":"Autre"}]'),
  0,
  'fill_report_addresses never overwrites a resolved address'
);
select is(
  public.fill_report_addresses(
    '[{"id":"66666666-1000-4000-8000-000000000002","lat":43.5,"lng":-1.5,"address":""}]'),
  1,
  'an empty address (no French address near the point) can be stored'
);
select is(
  (select address from public.reports where id = '66666666-1000-4000-8000-000000000002'),
  '',
  'the empty address is stored as resolved'
);
select throws_ok(
  $$ select public.fill_report_addresses('{"id":"66666666-1000-4000-8000-000000000001"}') $$,
  'P0001', 'p_items must be an array of at most 1000 items',
  'p_items must be an array'
);

-- ---------- service_role (backfill script): fill ----------
select set_config('request.jwt.claims', '{"role":"service_role"}', true);
reset role;
set local role service_role;
select is(
  public.fill_report_addresses(
    (select jsonb_agg(jsonb_build_object('id', id, 'lat', lat, 'lng', lng, 'address', 'Rue du Backfill'))
       from public.reports_public where title = 'Address created without')),
  1,
  'the service role can fill addresses (one-off backfill)'
);
reset role;
select set_config('request.jwt.claims',
  '{"sub":"66666666-0000-4000-8000-000000000002","role":"authenticated"}', true);
set local role authenticated;

-- ---------- moving the point clears the address ----------
update public.reports set location = 'SRID=4326;POINT(-1.48 43.49)'
 where id = '66666666-1000-4000-8000-000000000001';
select is(
  (select address from public.reports where id = '66666666-1000-4000-8000-000000000001'),
  null,
  'moving a report clears its address'
);
update public.reports set title = 'Address test 2 renamed'
 where id = '66666666-1000-4000-8000-000000000002';
select is(
  (select address from public.reports where id = '66666666-1000-4000-8000-000000000002'),
  '',
  'an update that keeps the position keeps the address'
);

select * from finish();
rollback;
