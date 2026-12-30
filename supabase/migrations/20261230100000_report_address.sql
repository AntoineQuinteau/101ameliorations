-- Postal address of a report (house number and street), for the transmission
-- CSV (spec §6.6). Reverse geocoded by the client from the French
-- Géoplateforme (BAN data): a migration cannot make HTTP calls.
--
--   null : not resolved yet (lookup failed, report older than this column,
--          or its position moved since);
--   ''   : resolved, no French address near the point (Spanish side of the
--          service area, open country). Not looked up again.
--
-- Written only by:
--   - create_report (the address the client resolved at creation);
--   - fill_report_addresses: staff at transmission CSV export time, for the
--     reports still at null, and the one-off backfill of older reports
--     (scripts/backfill-report-addresses.ts, run with the service key);
--   - this migration's trigger, which clears it whenever the position moves,
--     so an address never outlives the point it describes.
-- A plain update of the column is refused.

alter table public.reports
  add column address text
  constraint reports_address_length check (char_length(address) <= 200);

comment on column public.reports.address is
  'House number and street, reverse geocoded from the position (BAN). '
  'null: not resolved yet; empty: no French address near the point.';

-- ---------- reports_public: address, appended ----------
-- Appended at the end so `create or replace` works and the functions
-- returning this row type (create_report, reports_in_bbox, reports_nearby,
-- change_report_status) keep working without being recreated.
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
  d.number       as duplicate_of_number,
  k.address
from public.reports k
join public.profiles p on p.id = k.author_id
left join public.reports d on d.id = k.duplicate_of;

-- ---------- keep the address in step with the position ----------
create or replace function public.maintain_report_address()
returns trigger
language plpgsql
set search_path to ''
as $function$
begin
  if new.location is distinct from old.location then
    new.address := null;
    return new;
  end if;

  if new.address is distinct from old.address
     and coalesce(current_setting('app.filling_report_addresses', true), '') <> 'on' then
    raise exception 'a report address is maintained by the database';
  end if;

  return new;
end;
$function$;

create trigger reports_maintain_address
  before update on public.reports
  for each row execute function public.maintain_report_address();

-- ---------- create_report: takes the address resolved by the client ----------
-- A new trailing parameter with a default, so a client bundle from before
-- this migration still calls it (by name) without the address. Dropped and
-- recreated rather than overloaded: two candidates would be ambiguous for
-- PostgREST.
drop function public.create_report(
  lat double precision, lng double precision, category public.report_category,
  importance public.report_importance, title text, description text,
  category_other text, proposed_solution text
);

create function public.create_report(
  lat double precision,
  lng double precision,
  category public.report_category,
  importance public.report_importance,
  title text,
  description text,
  category_other text default null,
  proposed_solution text default null,
  address text default null
)
returns public.reports_public
language plpgsql
set search_path to ''
as $function$
declare
  new_id uuid;
  result public.reports_public;
begin
  insert into public.reports (
    author_id, location, category, category_other, importance, title, description,
    proposed_solution, address
  )
  values (
    auth.uid(),
    extensions.st_setsrid(extensions.st_makepoint(lng, lat), 4326)::extensions.geography,
    category,
    category_other,
    importance,
    title,
    description,
    proposed_solution,
    btrim(address)
  )
  returning id into new_id;

  select * into result from public.reports_public where id = new_id;
  return result;
end;
$function$;

revoke all on function public.create_report(
  double precision, double precision, public.report_category, public.report_importance,
  text, text, text, text, text
) from public, anon, authenticated, service_role;
grant execute on function public.create_report(
  double precision, double precision, public.report_category, public.report_importance,
  text, text, text, text, text
) to public, anon, authenticated, service_role;

-- ---------- fill_report_addresses: staff backfill at export time ----------
-- p_items: [{"id": uuid, "lat": number, "lng": number, "address": text}],
-- the point each address was resolved for. A report is only filled while its
-- address is still null and its position is still that point (to the
-- centimetre), so a report moved during the lookup keeps null and is looked
-- up again next time. Returns the number of reports filled.
create function public.fill_report_addresses(p_items jsonb)
returns integer
language plpgsql
security definer
set search_path to ''
as $function$
declare
  filled integer;
begin
  -- service_role: the one-off backfill (scripts/backfill-report-addresses.ts).
  if coalesce(auth.role(), '') <> 'service_role'
     and coalesce(public.current_user_role(), 'user') not in ('moderator', 'admin') then
    raise exception 'only a moderator or an admin can fill report addresses';
  end if;
  if coalesce(jsonb_typeof(p_items), '') <> 'array' then
    raise exception 'p_items must be an array of at most 1000 items';
  end if;
  if jsonb_array_length(p_items) > 1000 then
    raise exception 'p_items must be an array of at most 1000 items';
  end if;

  perform set_config('app.filling_report_addresses', 'on', true);

  update public.reports r
     set address = btrim(item.address)
    from jsonb_to_recordset(p_items)
           as item(id uuid, lat double precision, lng double precision, address text)
   where r.id = item.id
     and r.address is null
     and item.address is not null
     and extensions.st_dwithin(
           r.location,
           extensions.st_setsrid(extensions.st_makepoint(item.lng, item.lat), 4326)::extensions.geography,
           0.01);
  get diagnostics filled = row_count;

  perform set_config('app.filling_report_addresses', 'off', true);
  return filled;
end;
$function$;

revoke all on function public.fill_report_addresses(jsonb) from public, anon, authenticated, service_role;
grant execute on function public.fill_report_addresses(jsonb) to authenticated, service_role;
