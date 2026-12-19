-- Rename "klash" to "report" across the schema (the app now says
-- "signalement" in French and "report" in code).
--
-- Expand step of an expand/contract rename: the bundle deployed before this
-- migration (and any PWA tab still running it) keeps calling the old names,
-- so every old name it uses keeps working here, as a thin compatibility layer
-- at the bottom of this file:
--   * views `klashes`, `klash_photos`, `klashes_public` over the renamed
--     relations (security_invoker, so RLS still applies to the caller);
--   * the old RPCs as wrappers around the new ones;
--   * a `klash_id` column kept in sync with `report_id` on comments,
--     confirmations and status_changes, which the old bundle reads and writes
--     directly.
-- The next release drops all of it: see
-- supabase/deferred-migrations/drop_klash_compat.sql.
--
-- Not renamed: the storage bucket id `klash-photos`. A bucket id can't be
-- changed in SQL (it is part of every stored object's key), and it never
-- shows to users.
--
-- Function bodies are stored as text, so every function whose body mentions
-- a renamed object is recreated below with its body rewritten; views,
-- policies, constraints, defaults and triggers reference objects by OID and
-- follow the renames on their own.

-- ---------- types ----------
alter type public.klash_category rename to report_category;
alter type public.klash_importance rename to report_importance;
alter type public.klash_status rename to report_status;

-- ---------- tables, view, columns ----------
alter table public.klashes rename to reports;
alter table public.klash_photos rename to report_photos;
alter view public.klashes_public rename to reports_public;

alter table public.report_photos rename column klash_id to report_id;
alter table public.comments rename column klash_id to report_id;
alter table public.confirmations rename column klash_id to report_id;
alter table public.status_changes rename column klash_id to report_id;
alter table public.author_contact_lookups rename column klash_id to report_id;

-- ---------- constraints (a primary key renames its index too) ----------
alter table public.author_contact_lookups rename constraint author_contact_lookups_klash_id_fkey to author_contact_lookups_report_id_fkey;
alter table public.comments rename constraint comments_klash_id_fkey to comments_report_id_fkey;
alter table public.confirmations rename constraint confirmations_klash_id_fkey to confirmations_report_id_fkey;
alter table public.report_photos rename constraint klash_photos_author_id_fkey to report_photos_author_id_fkey;
alter table public.report_photos rename constraint klash_photos_klash_id_fkey to report_photos_report_id_fkey;
alter table public.report_photos rename constraint klash_photos_pkey to report_photos_pkey;
alter table public.report_photos rename constraint klash_photos_storage_path_prefix_check to report_photos_storage_path_prefix_check;
alter table public.reports rename constraint klashes_author_id_fkey to reports_author_id_fkey;
alter table public.reports rename constraint klashes_category_other_check to reports_category_other_check;
alter table public.reports rename constraint klashes_category_other_required_check to reports_category_other_required_check;
alter table public.reports rename constraint klashes_description_check to reports_description_check;
alter table public.reports rename constraint klashes_duplicate_of_fkey to reports_duplicate_of_fkey;
alter table public.reports rename constraint klashes_duplicate_of_not_self to reports_duplicate_of_not_self;
alter table public.reports rename constraint klashes_pkey to reports_pkey;
alter table public.reports rename constraint klashes_proposed_solution_check to reports_proposed_solution_check;
alter table public.reports rename constraint klashes_title_check to reports_title_check;
alter table public.status_changes rename constraint status_changes_klash_id_fkey
 to status_changes_report_id_fkey
;

-- ---------- remaining indexes ----------
alter index public.author_contact_lookups_klash_id_idx rename to author_contact_lookups_report_id_idx;
alter index public.comments_klash_id_idx rename to comments_report_id_idx;
alter index public.klash_photos_klash_id_idx rename to report_photos_report_id_idx;
alter index public.klashes_author_id_idx rename to reports_author_id_idx;
alter index public.klashes_created_at_idx rename to reports_created_at_idx;
alter index public.klashes_duplicate_of_idx rename to reports_duplicate_of_idx;
alter index public.klashes_location_idx rename to reports_location_idx;
alter index public.klashes_status_idx rename to reports_status_idx;
alter index public.status_changes_klash_id_idx
 rename to status_changes_report_id_idx
;

-- ---------- triggers ----------
alter trigger klash_photos_enforce_photo_limit on public.report_photos rename to report_photos_enforce_photo_limit;
alter trigger klash_photos_guard_storage_path on public.report_photos rename to report_photos_guard_storage_path;
alter trigger klashes_enforce_rate_limit on public.reports rename to reports_enforce_rate_limit;
alter trigger klashes_enforce_service_area on public.reports rename to reports_enforce_service_area;
alter trigger klashes_enforce_status_transition on public.reports rename to reports_enforce_status_transition;
alter trigger klashes_guard_authority_columns on public.reports rename to reports_guard_authority_columns;
alter trigger klashes_guard_system_columns on public.reports rename to reports_guard_system_columns;
alter trigger klashes_prevent_duplicate on public.reports rename to reports_prevent_duplicate;
alter trigger klashes_set_admin_area on public.reports rename to reports_set_admin_area;
alter trigger klashes_set_updated_at
 on public.reports rename to reports_set_updated_at
;

-- ---------- policies ----------
-- On storage.objects a rename needs table ownership the migration role lacks:
-- dropped and recreated identically instead (same command, roles and expressions).
alter policy klash_photos_delete_author_or_staff on public.report_photos rename to report_photos_delete_author_or_staff;
alter policy klash_photos_insert_klash_author_or_staff on public.report_photos rename to report_photos_insert_report_author_or_staff;
alter policy klash_photos_select_all on public.report_photos rename to report_photos_select_all;
alter policy klashes_delete_author_or_staff on public.reports rename to reports_delete_author_or_staff;
alter policy klashes_insert_own on public.reports rename to reports_insert_own;
alter policy klashes_select_all on public.reports rename to reports_select_all;
alter policy klashes_update_author_new on public.reports rename to reports_update_author_new;
alter policy klashes_update_authority on public.reports rename to reports_update_authority;
alter policy klashes_update_staff on public.reports rename to reports_update_staff;
drop policy klash_photos_objects_delete_author_or_staff on storage.objects;
create policy report_photos_objects_delete_author_or_staff on storage.objects as permissive for delete to authenticated
  using (((bucket_id = 'klash-photos'::text) AND ((storage.foldername(name))[1] ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'::text) AND ((public.current_user_role() = ANY (ARRAY['moderator'::public.user_role, 'admin'::public.user_role])) OR (EXISTS ( SELECT 1
   FROM public.report_photos p
  WHERE ((p.storage_path = objects.name) AND (p.author_id = auth.uid())))) OR (EXISTS ( SELECT 1
   FROM public.reports k
  WHERE ((k.id = ((storage.foldername(objects.name))[1])::uuid) AND (k.author_id = auth.uid()) AND (k.status = 'new'::public.report_status)))))));
drop policy klash_photos_objects_insert_klash_author on storage.objects;
create policy report_photos_objects_insert_report_author on storage.objects as permissive for insert to authenticated
  with check (((bucket_id = 'klash-photos'::text) AND ((storage.foldername(name))[1] ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'::text) AND (EXISTS ( SELECT 1
   FROM public.reports k
  WHERE ((k.id = ((storage.foldername(objects.name))[1])::uuid) AND ((public.current_user_role() = ANY (ARRAY['moderator'::public.user_role, 'admin'::public.user_role])) OR ((k.author_id = auth.uid()) AND (k.status = 'new'::public.report_status))))))));
drop policy klash_photos_objects_select_all on storage.objects;
create policy report_photos_objects_select_all on storage.objects as permissive for select to public
  using ((bucket_id = 'klash-photos'::text));

-- ---------- functions ----------
alter function public.can_change_klash_status(role user_role, from_status public.report_status, to_status public.report_status) rename to can_change_report_status;
alter function public.guard_klash_authority_columns() rename to guard_report_authority_columns;
alter function public.guard_klash_photo_storage_path() rename to guard_report_photo_storage_path;
alter function public.guard_klash_system_columns() rename to guard_report_system_columns;
alter function public.prevent_duplicate_klash() rename to prevent_duplicate_report;
alter function public.refresh_klash_admin_areas() rename to refresh_report_admin_areas;
alter function public.set_klash_admin_area() rename to set_report_admin_area;

CREATE OR REPLACE FUNCTION public.can_change_report_status(role user_role, from_status report_status, to_status report_status)
 RETURNS boolean
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO ''
AS $function$
  select case
    when role is null then false
    when from_status = to_status then false
    -- moderator: sorting mistakes only (spec §2, §3).
    when role in ('moderator', 'admin')
         and (
              (from_status = 'new' and to_status in ('rejected', 'duplicate'))
           or (from_status in ('rejected', 'duplicate') and to_status = 'new')
         ) then true
    -- authority: the processing pipeline, plus reopening (spec §2, §3).
    when role in ('authority', 'admin')
         and (
              (from_status = 'new'          and to_status = 'acknowledged')
           or (from_status = 'acknowledged' and to_status = 'in_progress')
           or (from_status = 'in_progress'  and to_status = 'resolved')
           or (from_status = 'resolved'     and to_status = 'in_progress')
         ) then true
    else false
  end;
$function$;

CREATE OR REPLACE FUNCTION public.delete_my_account()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  actor    uuid := auth.uid();
  sentinel constant uuid := '00000000-0000-4000-8000-000000000001';
begin
  if actor is null then
    raise exception 'authentication required to delete an account';
  end if;

  if actor = sentinel then
    raise exception 'the deleted-account profile cannot be deleted';
  end if;

  perform 1 from public.profiles where id = actor for update;

  perform set_config('app.anonymising_account', 'on', true);

  update public.reports        set author_id  = sentinel where author_id  = actor;
  update public.report_photos   set author_id  = sentinel where author_id  = actor;
  update public.comments       set author_id  = sentinel where author_id  = actor;
  update public.status_changes set changed_by = sentinel where changed_by = actor;

  -- Cleared immediately, not left for end of transaction — same reasoning
  -- as change_report_status's app.status_change: set_config(..., true) is
  -- transaction-scoped and PostgREST runs a whole request in one
  -- transaction, so leaving it on would exempt any later statement.
  perform set_config('app.anonymising_account', 'off', true);

  -- Withdrawn, not transferred (see the header note).
  delete from public.confirmations where user_id = actor;

  -- Cascades to public.profiles and to every auth.* table (identities,
  -- sessions, refresh tokens, one_time_tokens, mfa_factors, …), all of
  -- which reference auth.users with on delete cascade.
  delete from auth.users where id = actor;
end;
$function$;

CREATE OR REPLACE FUNCTION public.enforce_photo_limit()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
  photo_count integer;
begin
  select count(*) into photo_count
    from public.report_photos
   where report_id = new.report_id;

  if photo_count >= 12 then
    raise exception 'photo limit exceeded: max 12 photos per report';
  end if;

  return new;
end;
$function$;

CREATE OR REPLACE FUNCTION public.enforce_rate_limit()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
  recent_count integer;
begin
  select count(*) into recent_count
    from public.reports
   where author_id = new.author_id
     and created_at > now() - interval '24 hours';

  if recent_count >= 250 then
    raise exception 'rate limit exceeded: max 250 reports per 24h';
  end if;

  return new;
end;
$function$;

CREATE OR REPLACE FUNCTION public.enforce_status_transition()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
  actor_role public.user_role;
begin
  -- `before update of status` fires whenever the column is *named* in the
  -- SET list, even when its value is unchanged (Postgres checks the column
  -- list, not the values) — a client that PATCHes a whole row would hit this
  -- on every title edit, so the no-op case exits first, untouched.
  if new.status is not distinct from old.status then
    return new;
  end if;

  -- Only change_report_status() sets this flag, and it clears it on the very
  -- next statement. Anything else reaching here is a direct UPDATE that
  -- would leave status_changes with a hole in it.
  if coalesce(current_setting('app.status_change', true), '') <> 'on' then
    raise exception
      'a report status can only be changed through change_report_status()';
  end if;

  actor_role := public.current_user_role();

  if not public.can_change_report_status(actor_role, old.status, new.status) then
    raise exception 'role % cannot change a report status from % to %',
      coalesce(actor_role::text, 'anonymous'), old.status, new.status;
  end if;

  -- resolved_at is owned by this trigger, never by the caller: set on
  -- arrival at 'resolved', cleared on reopening. reports_in_bbox and
  -- reports_nearby both filter resolved reports on
  -- `resolved_at > now() - interval '...'`, so a resolved report with a null
  -- resolved_at silently vanishes from the map — this is the exact bug
  -- verified against reports_update_author_new before this migration.
  if new.status = 'resolved' then
    new.resolved_at := now();
  elsif old.status = 'resolved' then
    new.resolved_at := null;
  end if;

  return new;
end;
$function$;

CREATE OR REPLACE FUNCTION public.guard_report_authority_columns()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
  if coalesce(public.current_user_role(), 'user') <> 'authority' then
    return new;
  end if;

  -- Their own report: they act as its author, not as the agglo (spec §2).
  if old.author_id = auth.uid() then
    return new;
  end if;

  if new.location            is distinct from old.location
     or new.category           is distinct from old.category
     or new.category_other     is distinct from old.category_other
     or new.importance         is distinct from old.importance
     or new.title              is distinct from old.title
     or new.description        is distinct from old.description
     or new.proposed_solution  is distinct from old.proposed_solution
     or new.duplicate_of       is distinct from old.duplicate_of then
    raise exception 'an authority can only change a report status';
  end if;

  return new;
end;
$function$;

CREATE OR REPLACE FUNCTION public.guard_report_photo_storage_path()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
  if ((string_to_array(new.storage_path, '/'))[1])::uuid <> new.report_id then
    raise exception 'a photo storage_path must be under its own report_id folder';
  end if;
  return new;
end;
$function$;

CREATE OR REPLACE FUNCTION public.guard_report_system_columns()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
  if pg_trigger_depth() > 1 then
    return new;
  end if;

  if coalesce(current_setting('app.anonymising_account', true), '') = 'on' then
    return new;
  end if;

  if new.id                  is distinct from old.id
     or new.author_id           is distinct from old.author_id
     or new.created_at          is distinct from old.created_at
     or new.confirmations_count is distinct from old.confirmations_count
     or new.comments_count      is distinct from old.comments_count
     or (new.status is not distinct from old.status
         and new.resolved_at is distinct from old.resolved_at) then
    raise exception
      'report identity, counters and timestamps are maintained by the database';
  end if;

  return new;
end;
$function$;

CREATE OR REPLACE FUNCTION public.prevent_duplicate_report()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
  duplicate_exists boolean;
begin
  select exists (
    select 1
      from public.reports k
     where k.author_id = new.author_id
       and k.title = new.title
       and k.category = new.category
       and k.category_other is not distinct from new.category_other
       and k.created_at > now() - interval '60 seconds'
       and extensions.st_dwithin(k.location, new.location, 0.1)
  ) into duplicate_exists;

  if duplicate_exists then
    raise exception 'duplicate report: an identical report was created less than 60 seconds ago';
  end if;

  return new;
end;
$function$;

CREATE OR REPLACE FUNCTION public.refresh_comments_count()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  target uuid := coalesce(new.report_id, old.report_id);
begin
  update public.reports k
     set comments_count = (
       select count(*) from public.comments c
        where c.report_id = target and c.hidden = false
     )
   where k.id = target;
  return null;
end;
$function$;

CREATE OR REPLACE FUNCTION public.refresh_confirmations_count()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  target uuid := coalesce(new.report_id, old.report_id);
begin
  update public.reports k
     set confirmations_count = (
       select count(*) from public.confirmations c where c.report_id = target
     )
   where k.id = target;
  return null;
end;
$function$;

CREATE OR REPLACE FUNCTION public.refresh_report_admin_areas()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  alter table public.reports disable trigger reports_set_admin_area;
  alter table public.reports disable trigger reports_set_updated_at;

  update public.reports k
     set insee_code   = f.insee_code,
         commune_name = f.name,
         epci_siren   = f.epci_siren,
         epci_name    = f.epci_name
    from (select id, location from public.reports) l
    left join lateral public.find_commune(l.location) f on true
   where k.id = l.id;

  alter table public.reports enable trigger reports_set_admin_area;
  alter table public.reports enable trigger reports_set_updated_at;
end;
$function$;

CREATE OR REPLACE FUNCTION public.set_report_admin_area()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  found record;
begin
  if tg_op = 'UPDATE' and new.location is not distinct from old.location then
    new.insee_code   := old.insee_code;
    new.commune_name := old.commune_name;
    new.epci_siren   := old.epci_siren;
    new.epci_name    := old.epci_name;
    return new;
  end if;

  select * into found from public.find_commune(new.location);
  new.insee_code   := found.insee_code;
  new.commune_name := found.name;
  new.epci_siren   := found.epci_siren;
  new.epci_name    := found.epci_name;
  return new;
end;
$function$;

-- campaign_stats: its `klashes` output column becomes `reports`, which needs a
-- drop and create (admin-only page; the old bundle just fails to parse it
-- until it reloads).
drop function public.campaign_stats(p_touch text);
CREATE OR REPLACE FUNCTION public.campaign_stats(p_touch text DEFAULT 'first'::text)
 RETURNS TABLE(slug text, source text, medium text, campaign text, content text, destination text, is_active boolean, created_at timestamp with time zone, scans bigint, signups bigint, installs bigint, reports bigint)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if not public.current_user_can_manage_campaigns() then
    raise exception 'only a campaign manager can read campaign statistics';
  end if;
  if p_touch not in ('first', 'last') then
    raise exception 'p_touch must be first or last';
  end if;

  return query
  with links as (
    select l.slug, l.source, l.medium::text as medium, l.campaign, l.content,
           l.destination, l.is_active, l.created_at,
           (select count(*) from public.campaign_link_scans s
             where s.slug = l.slug and s.link_was_active) as scans
    from public.campaign_links l
  ),
  signups as (
    select case when p_touch = 'first' then pa.first_source else pa.last_source end as source,
           (case when p_touch = 'first' then pa.first_medium else pa.last_medium end)::text as medium,
           coalesce(case when p_touch = 'first' then pa.first_campaign else pa.last_campaign end, '') as campaign,
           coalesce(case when p_touch = 'first' then pa.first_content else pa.last_content end, '') as content,
           count(*) as n
    from public.profile_attributions pa
    join auth.users u on u.id = pa.profile_id
    where u.email_confirmed_at is not null
    group by 1, 2, 3, 4
  ),
  installs as (
    select case when p_touch = 'first' then e.first_source else e.last_source end as source,
           (case when p_touch = 'first' then e.first_medium else e.last_medium end)::text as medium,
           coalesce(case when p_touch = 'first' then e.first_campaign else e.last_campaign end, '') as campaign,
           coalesce(case when p_touch = 'first' then e.first_content else e.last_content end, '') as content,
           count(*) as n
    from public.install_events e
    group by 1, 2, 3, 4
  ),
  reported as (
    select case when p_touch = 'first' then pa.first_source else pa.last_source end as source,
           (case when p_touch = 'first' then pa.first_medium else pa.last_medium end)::text as medium,
           coalesce(case when p_touch = 'first' then pa.first_campaign else pa.last_campaign end, '') as campaign,
           coalesce(case when p_touch = 'first' then pa.first_content else pa.last_content end, '') as content,
           count(*) as n
    from public.reports k
    join public.profile_attributions pa on pa.profile_id = k.author_id
    join auth.users u on u.id = pa.profile_id
    where u.email_confirmed_at is not null
      and k.status not in ('rejected', 'duplicate')
    group by 1, 2, 3, 4
  ),
  -- A report author is always a counted sign-up, so `reported` adds no key.
  keys as (
    select k.source, k.medium, k.campaign, k.content from links k
    union select k.source, k.medium, k.campaign, k.content from signups k
    union select k.source, k.medium, k.campaign, k.content from installs k
  )
  select l.slug, k.source, k.medium, k.campaign, k.content,
         l.destination, l.is_active, l.created_at,
         coalesce(l.scans, 0), coalesce(s.n, 0), coalesce(i.n, 0), coalesce(r.n, 0)
  from keys k
  left join links l
    on l.source = k.source and l.medium is not distinct from k.medium
   and l.campaign = k.campaign and l.content = k.content
  left join signups s
    on s.source = k.source and s.medium is not distinct from k.medium
   and s.campaign = k.campaign and s.content = k.content
  left join installs i
    on i.source = k.source and i.medium is not distinct from k.medium
   and i.campaign = k.campaign and i.content = k.content
  left join reported r
    on r.source = k.source and r.medium is not distinct from k.medium
   and r.campaign = k.campaign and r.content = k.content
  order by l.created_at desc nulls last, k.source, k.campaign, k.content;
end;
$function$;
revoke all on function public.campaign_stats(p_touch text) from public, anon, authenticated, service_role;
grant execute on function public.campaign_stats(p_touch text) to authenticated, service_role;

CREATE OR REPLACE FUNCTION public.create_report(lat double precision, lng double precision, category report_category, importance report_importance, title text, description text, category_other text DEFAULT NULL::text, proposed_solution text DEFAULT NULL::text)
 RETURNS public.reports_public
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
  new_id uuid;
  result public.reports_public;
begin
  insert into public.reports (
    author_id, location, category, category_other, importance, title, description,
    proposed_solution
  )
  values (
    auth.uid(),
    extensions.st_setsrid(extensions.st_makepoint(lng, lat), 4326)::extensions.geography,
    category,
    category_other,
    importance,
    title,
    description,
    proposed_solution
  )
  returning id into new_id;

  select * into result from public.reports_public where id = new_id;
  return result;
end;
$function$;
revoke all on function public.create_report(lat double precision, lng double precision, category report_category, importance report_importance, title text, description text, category_other text, proposed_solution text) from public, anon, authenticated, service_role;
grant execute on function public.create_report(lat double precision, lng double precision, category report_category, importance report_importance, title text, description text, category_other text, proposed_solution text) to public, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.reports_in_bbox(min_lat double precision, min_lng double precision, max_lat double precision, max_lng double precision)
 RETURNS SETOF public.reports_public
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  select v.*
  from public.reports_public v
  join public.reports k on k.id = v.id
  where extensions.st_intersects(
          k.location,
          extensions.st_makeenvelope(
            least(min_lng, max_lng), least(min_lat, max_lat),
            greatest(min_lng, max_lng), greatest(min_lat, max_lat),
            4326
          )::extensions.geography
        )
    and v.status not in ('rejected', 'duplicate')
    and (v.status <> 'resolved' or v.resolved_at > now() - interval '90 days')
  order by v.created_at desc
  limit 2000;
$function$;
revoke all on function public.reports_in_bbox(min_lat double precision, min_lng double precision, max_lat double precision, max_lng double precision) from public, anon, authenticated, service_role;
grant execute on function public.reports_in_bbox(min_lat double precision, min_lng double precision, max_lat double precision, max_lng double precision) to public, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.reports_nearby(origin_lat double precision, origin_lng double precision, radius_m double precision)
 RETURNS SETOF public.reports_public
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  select v.*
  from public.reports_public v
  join public.reports k on k.id = v.id
  where extensions.st_dwithin(
          k.location,
          extensions.st_setsrid(extensions.st_makepoint(origin_lng, origin_lat), 4326)::extensions.geography,
          radius_m
        )
    and v.status not in ('rejected', 'duplicate')
    and (v.status <> 'resolved' or v.resolved_at > now() - interval '30 days')
  order by v.created_at desc
  limit 50;
$function$;
revoke all on function public.reports_nearby(origin_lat double precision, origin_lng double precision, radius_m double precision) from public, anon, authenticated, service_role;
grant execute on function public.reports_nearby(origin_lat double precision, origin_lng double precision, radius_m double precision) to public, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.change_report_status(report_id uuid, to_status report_status, note text DEFAULT NULL::text)
 RETURNS public.reports_public
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  actor      uuid := auth.uid();
  actor_role public.user_role;
  from_state public.report_status;
  result     public.reports_public;
begin
  if actor is null then
    raise exception 'authentication required to change a report status';
  end if;

  actor_role := public.current_user_role();

  select k.status into from_state
    from public.reports k
   where k.id = change_report_status.report_id
   for update; -- serialises two concurrent moderator/authority clicks

  if from_state is null then
    raise exception 'report % not found', change_report_status.report_id;
  end if;

  if not public.can_change_report_status(actor_role, from_state, to_status) then
    raise exception 'role % cannot change a report status from % to %',
      coalesce(actor_role::text, 'anonymous'), from_state, to_status;
  end if;

  if note is not null and char_length(note) > 500 then
    raise exception 'a status note is limited to 500 characters';
  end if;

  perform set_config('app.status_change', 'on', true);

  update public.reports k
     set status = to_status
   where k.id = change_report_status.report_id;

  perform set_config('app.status_change', 'off', true);

  insert into public.status_changes (report_id, changed_by, from_status, to_status, note)
  values (change_report_status.report_id, actor, from_state, to_status,
          nullif(btrim(note), ''));

  select * into result from public.reports_public v
   where v.id = change_report_status.report_id;
  return result;
end;
$function$;
revoke all on function public.change_report_status(report_id uuid, to_status report_status, note text) from public, anon, authenticated, service_role;
grant execute on function public.change_report_status(report_id uuid, to_status report_status, note text) to authenticated, service_role;

CREATE OR REPLACE FUNCTION public.get_report_author_contact(report_id uuid)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  actor       uuid := auth.uid();
  actor_role  public.user_role;
  target      uuid;
  contact     text;
begin
  if actor is null then
    raise exception 'authentication required to look up a report author contact';
  end if;

  actor_role := public.current_user_role();

  if coalesce(actor_role, 'user') not in ('moderator', 'authority', 'admin') then
    raise exception
      'only a moderator, an authority or an admin can look up a report author contact';
  end if;

  select k.author_id into target
    from public.reports k
   where k.id = get_report_author_contact.report_id;

  if target is null then
    raise exception 'report % not found', get_report_author_contact.report_id;
  end if;

  select u.email into contact from auth.users u where u.id = target;

  -- Journalised before returning, not after: a failure to write the audit
  -- row must abort the disclosure, not follow it.
  insert into public.author_contact_lookups
    (report_id, looked_up_by, author_id, looked_up_role)
  values
    (get_report_author_contact.report_id, actor, target, actor_role);

  return contact;
end;
$function$;
revoke all on function public.get_report_author_contact(report_id uuid) from public, anon, authenticated, service_role;
grant execute on function public.get_report_author_contact(report_id uuid) to authenticated, service_role;

-- ---------- compatibility layer for the previously deployed bundle ----------
-- Everything below goes away in supabase/deferred-migrations/drop_klash_compat.sql.

create view public.klashes with (security_invoker = on) as
  select * from public.reports;
create view public.klash_photos with (security_invoker = on) as
  select id, report_id as klash_id, author_id, storage_path, width, height, created_at
  from public.report_photos;
create view public.klashes_public with (security_invoker = on) as
  select * from public.reports_public;
grant select, insert, update, delete on public.klashes, public.klash_photos to anon, authenticated;
grant select on public.klashes_public to anon, authenticated;

create or replace function public.create_klash(lat double precision, lng double precision, category public.report_category, importance public.report_importance, title text, description text, category_other text DEFAULT NULL::text, proposed_solution text DEFAULT NULL::text)
returns public.reports_public
language sql
set search_path = ''
as $$
  select public.create_report(lat => create_klash.lat, lng => create_klash.lng, category => create_klash.category, importance => create_klash.importance, title => create_klash.title, description => create_klash.description, category_other => create_klash.category_other, proposed_solution => create_klash.proposed_solution)
$$;
revoke all on function public.create_klash(lat double precision, lng double precision, category public.report_category, importance public.report_importance, title text, description text, category_other text, proposed_solution text) from public, anon, authenticated, service_role;
grant execute on function public.create_klash(lat double precision, lng double precision, category public.report_category, importance public.report_importance, title text, description text, category_other text, proposed_solution text) to public, anon, authenticated, service_role;

create or replace function public.klashes_in_bbox(min_lat double precision, min_lng double precision, max_lat double precision, max_lng double precision)
returns SETOF public.reports_public
language sql
set search_path = ''
as $$
  select * from public.reports_in_bbox(min_lat => klashes_in_bbox.min_lat, min_lng => klashes_in_bbox.min_lng, max_lat => klashes_in_bbox.max_lat, max_lng => klashes_in_bbox.max_lng)
$$;
revoke all on function public.klashes_in_bbox(min_lat double precision, min_lng double precision, max_lat double precision, max_lng double precision) from public, anon, authenticated, service_role;
grant execute on function public.klashes_in_bbox(min_lat double precision, min_lng double precision, max_lat double precision, max_lng double precision) to public, anon, authenticated, service_role;

create or replace function public.klashes_nearby(origin_lat double precision, origin_lng double precision, radius_m double precision)
returns SETOF public.reports_public
language sql
set search_path = ''
as $$
  select * from public.reports_nearby(origin_lat => klashes_nearby.origin_lat, origin_lng => klashes_nearby.origin_lng, radius_m => klashes_nearby.radius_m)
$$;
revoke all on function public.klashes_nearby(origin_lat double precision, origin_lng double precision, radius_m double precision) from public, anon, authenticated, service_role;
grant execute on function public.klashes_nearby(origin_lat double precision, origin_lng double precision, radius_m double precision) to public, anon, authenticated, service_role;

create or replace function public.change_klash_status(klash_id uuid, to_status public.report_status, note text DEFAULT NULL::text)
returns public.reports_public
language sql
set search_path = ''
as $$
  select public.change_report_status(report_id => change_klash_status.klash_id, to_status => change_klash_status.to_status, note => change_klash_status.note)
$$;
revoke all on function public.change_klash_status(klash_id uuid, to_status public.report_status, note text) from public, anon, authenticated, service_role;
grant execute on function public.change_klash_status(klash_id uuid, to_status public.report_status, note text) to authenticated, service_role;

create or replace function public.get_klash_author_contact(klash_id uuid)
returns text
language sql
set search_path = ''
as $$
  select public.get_report_author_contact(report_id => get_klash_author_contact.klash_id)
$$;
revoke all on function public.get_klash_author_contact(klash_id uuid) from public, anon, authenticated, service_role;
grant execute on function public.get_klash_author_contact(klash_id uuid) to authenticated, service_role;

-- comments, confirmations, status_changes: the old bundle filters, reads and
-- inserts on `klash_id`. A plain mirror column, filled from whichever of the
-- two the writer set.
create function public.sync_legacy_klash_id()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and new.klash_id is distinct from old.klash_id
     and new.report_id is not distinct from old.report_id then
    new.report_id := new.klash_id;
  end if;
  new.report_id := coalesce(new.report_id, new.klash_id);
  new.klash_id := new.report_id;
  return new;
end;
$$;

alter table public.comments add column klash_id uuid;
-- Backfill without firing the table's own triggers (updated_at, guards).
alter table public.comments disable trigger user;
update public.comments set klash_id = report_id;
alter table public.comments enable trigger user;
create trigger comments_sync_legacy_klash_id
  before insert or update on public.comments
  for each row execute function public.sync_legacy_klash_id();

alter table public.confirmations add column klash_id uuid;
-- Backfill without firing the table's own triggers (updated_at, guards).
alter table public.confirmations disable trigger user;
update public.confirmations set klash_id = report_id;
alter table public.confirmations enable trigger user;
create trigger confirmations_sync_legacy_klash_id
  before insert or update on public.confirmations
  for each row execute function public.sync_legacy_klash_id();

alter table public.status_changes add column klash_id uuid;
-- Backfill without firing the table's own triggers (updated_at, guards).
alter table public.status_changes disable trigger user;
update public.status_changes set klash_id = report_id;
alter table public.status_changes enable trigger user;
create trigger status_changes_sync_legacy_klash_id
  before insert or update on public.status_changes
  for each row execute function public.sync_legacy_klash_id();

