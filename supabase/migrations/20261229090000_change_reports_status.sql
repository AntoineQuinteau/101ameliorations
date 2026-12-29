-- Batch status change for /admin's selection (spec §4, §6.6):
-- change_reports_status(report_ids, to_status, note).
--
-- A thin loop over change_report_status(), so a batch change is exactly a
-- series of single changes: the same role/transition check
-- (can_change_report_status), the same resolved_at handling and one
-- status_changes row per report, with the same note. The whole call is one
-- statement, so one forbidden transition, unknown report or invalid note
-- aborts it and rolls every earlier change of the batch back: all or nothing.
--
-- SECURITY INVOKER: it needs no privilege of its own. change_report_status()
-- is the SECURITY DEFINER part, and re-checks the caller's role per report.
-- Reports are visited in id order, so that two overlapping batches take
-- their row locks (change_report_status's `for update`) in the same order and
-- cannot deadlock each other.
create or replace function public.change_reports_status(
  report_ids uuid[],
  to_status public.report_status,
  note text default null
)
 returns integer
 language plpgsql
 security invoker
 set search_path to ''
as $function$
declare
  target  uuid;
  changed integer := 0;
begin
  if auth.uid() is null then
    raise exception 'authentication required to change report statuses';
  end if;

  if report_ids is null or cardinality(report_ids) = 0 then
    raise exception 'a batch status change needs at least one report';
  end if;

  if cardinality(report_ids) > 1000 then
    raise exception 'a batch status change is limited to 1000 reports';
  end if;

  -- count(distinct) skips nulls, so this also refuses a null element. A
  -- repeated id would otherwise fail on its second visit (from = to) with a
  -- less helpful message.
  if (select count(distinct id) from unnest(report_ids) as t (id))
     <> cardinality(report_ids) then
    raise exception 'a batch status change cannot list a report twice, or a null report';
  end if;

  for target in
    select id from unnest(report_ids) as t (id) order by id
  loop
    perform public.change_report_status(
      target,
      change_reports_status.to_status,
      change_reports_status.note
    );
    changed := changed + 1;
  end loop;

  return changed;
end;
$function$;

revoke all on function public.change_reports_status(uuid[], public.report_status, text)
  from public, anon, authenticated, service_role;
grant execute on function public.change_reports_status(uuid[], public.report_status, text)
  to authenticated, service_role;
