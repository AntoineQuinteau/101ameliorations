import { supabase } from '../lib/supabase'
import type { ReportStatus } from '../types/report'
import { reportFromRow, type Report } from '../types/report'
import { statusChangeFromRow, type StatusChange } from '../types/statusChange'

// Every read embeds the actor's display_name/organization/role via the
// status_changes_changed_by_fkey relationship, the same pattern
// comments.ts uses for COMMENT_SELECT.
const STATUS_CHANGE_SELECT =
  '*, profiles!status_changes_changed_by_fkey(display_name, organization, role)'

/** Status history for a report, oldest first, for the "Historique des
 * statuts" section of the report detail (spec §6.3). RLS (`status_changes_select_all`)
 * is public, so this is safe to call for any visitor. */
export async function fetchStatusHistory(reportId: string): Promise<StatusChange[]> {
  const { data, error } = await supabase
    .from('status_changes')
    .select(STATUS_CHANGE_SELECT)
    .eq('report_id', reportId)
    .order('created_at', { ascending: true })
  if (error) throw error
  return data.map(statusChangeFromRow)
}

/** Moves a report to `toStatus`, with an optional note (spec §3, §6.3), via
 * the `change_report_status` RPC — the only supported way to do this: the
 * database has no other path that both validates the role/transition graph
 * and writes the status_changes history row (that table has no INSERT
 * policy; the RPC is SECURITY DEFINER for exactly that write). */
export async function changeReportStatus(
  reportId: string,
  toStatus: ReportStatus,
  note: string | null,
): Promise<Report> {
  const { data, error } = await supabase.rpc('change_report_status', {
    report_id: reportId,
    to_status: toStatus,
    // The generated type has `note: string | undefined` (gen_types doesn't
    // mark a `default null` SQL parameter as nullable), but the RPC's
    // plpgsql body treats a null note the same as an absent one — the DB,
    // not this type, is authoritative (same idiom as createReport's
    // `description` cast in src/api/reports.ts).
    note: note as string | undefined,
  })
  if (error) throw error
  return reportFromRow(data)
}
