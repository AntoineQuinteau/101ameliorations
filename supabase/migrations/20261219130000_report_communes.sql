-- The communes that have at least one report, for /admin's commune filter
-- (spec §6.6, "zone"). The communes table holds every commune touching the
-- service area (over 2,000 rows), far too many for a dropdown; the distinct
-- values of reports.insee_code/commune_name are the useful list, and
-- PostgREST has no DISTINCT, hence a function.
--
-- Reads reports_public, so it sees exactly what a client already can (no
-- personal data: an INSEE code, a name and a count). Security invoker, like
-- reports_in_bbox. One row per insee_code, which is what the filter matches:
-- commune_name is frozen at report time (see set_report_admin_area), so a
-- commune renamed between two COG vintages can carry two names; the name of
-- its most recent report is shown.
create function public.report_communes()
 returns table (insee_code text, commune_name text, reports_count bigint)
 language sql
 stable
 set search_path to ''
as $function$
  select c.insee_code, c.commune_name, c.reports_count
  from (
    select
      v.insee_code::text as insee_code,
      (array_agg(v.commune_name order by v.created_at desc))[1] as commune_name,
      count(*) as reports_count
    from public.reports_public v
    where v.insee_code is not null and v.commune_name is not null
    group by v.insee_code
  ) c
  order by c.commune_name, c.insee_code;
$function$;

revoke all on function public.report_communes() from public;
grant execute on function public.report_communes() to anon, authenticated;
