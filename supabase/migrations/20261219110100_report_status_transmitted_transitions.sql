-- Wires the `transmitted` status into the lifecycle graph (spec §3):
--   new ──(moderator)──> transmitted ──(authority)──> acknowledged
-- The step is optional: an authority may still acknowledge a `new` report
-- directly. Admin holds both halves, as before.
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
    -- moderator: sorting, sorting mistakes, and forwarding to the
    -- authority (spec §2, §3).
    when role in ('moderator', 'admin')
         and (
              (from_status = 'new' and to_status in ('rejected', 'duplicate', 'transmitted'))
           or (from_status in ('rejected', 'duplicate') and to_status = 'new')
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
