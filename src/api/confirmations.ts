import { supabase } from '../lib/supabase'

/** Whether the given user has already confirmed this report. RLS
 * (`confirmations_select_all`) allows reading any row, so this simply checks
 * for existence of the (report_id, user_id) pair. */
export async function fetchMyConfirmation(reportId: string, userId: string): Promise<boolean> {
  const { data, error } = await supabase
    .from('confirmations')
    .select('report_id')
    .eq('report_id', reportId)
    .eq('user_id', userId)
    .maybeSingle()
  if (error) throw error
  return data !== null
}

/** Confirms a report (+1, spec §6.3). The `confirmations_insert_self` policy
 * rejects this for the report's own author — the UI disables the button for
 * them, but the DB is the real guard. */
export async function confirmReport(reportId: string, userId: string): Promise<void> {
  const { error } = await supabase
    .from('confirmations')
    .insert({ report_id: reportId, user_id: userId })
  if (error) throw error
}

/** Removes a confirmation (toggle off). */
export async function unconfirmReport(reportId: string, userId: string): Promise<void> {
  const { error } = await supabase
    .from('confirmations')
    .delete()
    .eq('report_id', reportId)
    .eq('user_id', userId)
  if (error) throw error
}
