-- Wires the `validated` status in (spec §3):
--   resolved ──(moderator)──> validated
--   resolved ──(moderator)──> in_progress   (the association disputes the fix)
--   validated ──(moderator)──> resolved     (validation made by mistake)
--   validated ──(moderator)──> in_progress  (the issue came back)
-- The authority cannot move a validated report: only the association
-- confirms or reopens it. Admin holds both halves, as before.
--
-- A validated report is a resolved one the association has confirmed, so it
-- keeps its resolved_at and the map treats it like a resolved report (muted,
-- gone 90 days after resolution; 30 days in reports_nearby).
--
-- The UI mirror is src/lib/reportTransitions.ts; the exhaustive matrix is
-- supabase/tests/status_transitions_matrix_test.sql.

create or replace function public.can_change_report_status(
  role user_role,
  from_status report_status,
  to_status report_status
)
 returns boolean
 language sql
 immutable
 set search_path to ''
as $function$
  select case
    when role is null then false
    when from_status = to_status then false
    -- moderator: sorting, sorting mistakes, forwarding to the authority, and
    -- confirming (or disputing) the authority's work (spec §2, §3).
    when role in ('moderator', 'admin')
         and (
              (from_status = 'new' and to_status in ('rejected', 'duplicate', 'transmitted'))
           or (from_status in ('rejected', 'duplicate', 'transmitted') and to_status = 'new')
           or (from_status = 'resolved'  and to_status in ('validated', 'in_progress'))
           or (from_status = 'validated' and to_status in ('resolved', 'in_progress'))
         ) then true
    -- authority: the processing pipeline, plus reopening (spec §2, §3).
    when role in ('authority', 'admin')
         and (
              (from_status in ('new', 'transmitted') and to_status = 'acknowledged')
           or (from_status = 'acknowledged' and to_status = 'in_progress')
           or (from_status = 'in_progress'  and to_status = 'resolved')
           or (from_status = 'resolved'     and to_status = 'in_progress')
         ) then true
    else false
  end;
$function$;

create or replace function public.enforce_status_transition()
 returns trigger
 language plpgsql
 set search_path to ''
as $function$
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
  -- arrival at 'resolved' from the pipeline, kept while the report moves
  -- between 'resolved' and 'validated' (validating, or undoing a
  -- validation, does not change when the work was done), cleared on
  -- reopening. reports_in_bbox and reports_nearby filter resolved and
  -- validated reports on `resolved_at > now() - interval '...'`, so one
  -- with a null resolved_at would silently vanish from the map.
  if new.status in ('resolved', 'validated') then
    if old.status not in ('resolved', 'validated') then
      new.resolved_at := now();
    end if;
  else
    new.resolved_at := null;
  end if;

  return new;
end;
$function$;

create or replace function public.reports_in_bbox(
  min_lat double precision,
  min_lng double precision,
  max_lat double precision,
  max_lng double precision
)
 returns setof reports_public
 language sql
 stable
 set search_path to ''
as $function$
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
    and (v.status not in ('resolved', 'validated')
         or v.resolved_at > now() - interval '90 days')
  order by v.created_at desc
  limit 2000;
$function$;

create or replace function public.reports_nearby(
  origin_lat double precision,
  origin_lng double precision,
  radius_m double precision
)
 returns setof reports_public
 language sql
 stable
 set search_path to ''
as $function$
  select v.*
  from public.reports_public v
  join public.reports k on k.id = v.id
  where extensions.st_dwithin(
          k.location,
          extensions.st_setsrid(extensions.st_makepoint(origin_lng, origin_lat), 4326)::extensions.geography,
          radius_m
        )
    and v.status not in ('rejected', 'duplicate')
    and (v.status not in ('resolved', 'validated')
         or v.resolved_at > now() - interval '30 days')
  order by v.created_at desc
  limit 50;
$function$;
