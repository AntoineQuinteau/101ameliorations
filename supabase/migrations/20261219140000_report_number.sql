-- Short public reference for reports (spec §4 "Référence courte"): a number
-- attributed by the database in creation order, shown, exported and shared
-- as "S45783" (URL /s45783). The uuid stays the primary key and the key of
-- every relation; the number is only for humans.

-- ---------- column, backfilled in creation order ----------
alter table public.reports add column number bigint;

-- The backfill must not go through the row triggers: set_updated_at would
-- rewrite every updated_at, and the guards are irrelevant to a migration.
alter table public.reports disable trigger user;

update public.reports r
set number = numbered.rn
from (
  select id, row_number() over (order by created_at, id) as rn
  from public.reports
) numbered
where numbered.id = r.id;

alter table public.reports enable trigger user;

alter table public.reports alter column number set not null;

-- Identity after the backfill, starting right after the highest number given
-- above. GENERATED ALWAYS: an insert or update cannot supply a value (only
-- OVERRIDING SYSTEM VALUE, which no client path uses).
do $$
declare
  next_number bigint;
begin
  select coalesce(max(number), 0) + 1 into next_number from public.reports;
  execute format(
    'alter table public.reports alter column number add generated always as identity (start with %s)',
    next_number
  );
end;
$$;

alter table public.reports add constraint reports_number_key unique (number);

-- ---------- guard: the number is never rewritten ----------
-- GENERATED ALWAYS already rejects an explicit value, but `set number =
-- default` would draw a fresh one: renumbering is refused like the other
-- identity columns. Same function as before plus `number`.
create or replace function public.guard_report_system_columns()
returns trigger
language plpgsql
set search_path to ''
as $function$
begin
  if pg_trigger_depth() > 1 then
    return new;
  end if;

  if coalesce(current_setting('app.anonymising_account', true), '') = 'on' then
    return new;
  end if;

  if new.id                  is distinct from old.id
     or new.number              is distinct from old.number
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

-- ---------- reports_public: number and duplicate_of_number, appended ----------
-- Appending columns keeps `create or replace` possible, so the functions
-- returning this row type (create_report, reports_in_bbox, reports_nearby,
-- change_report_status) carry the new columns without being recreated.
-- duplicate_of_number lets a duplicate link to its original's /s<number>
-- and the export carry the original's reference; the left join reads
-- `reports` under the caller's RLS (security_invoker), like the view itself.
create or replace view public.reports_public
  with (security_invoker = on) as
select
  k.id,
  k.author_id,
  extensions.st_y(k.location::extensions.geometry) as lat,
  extensions.st_x(k.location::extensions.geometry) as lng,
  k.category,
  k.category_other,
  k.importance,
  k.status,
  k.title,
  k.description,
  k.proposed_solution,
  k.duplicate_of,
  k.confirmations_count,
  k.comments_count,
  k.created_at,
  k.updated_at,
  k.resolved_at,
  p.display_name as author_display_name,
  p.organization as author_organization,
  p.role         as author_role,
  k.insee_code,
  k.commune_name,
  k.epci_siren,
  k.epci_name,
  k.number,
  d.number       as duplicate_of_number
from public.reports k
join public.profiles p on p.id = k.author_id
left join public.reports d on d.id = k.duplicate_of;
