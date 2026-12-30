import { useQuery } from '@tanstack/react-query'
import { fetchStatusHistory } from '../../api/statusChanges'
import { statusChangeKeys, transmissionKeys } from '../../api/queryKeys'
import { fetchReportReminders } from '../../api/transmissions'

/** Status history for a report's detail page (spec §6.3). Public read, same
 * as comments — no auth gating needed. */
export function useStatusHistory(reportId: string) {
  return useQuery({
    queryKey: statusChangeKeys.byReport(reportId),
    queryFn: () => fetchStatusHistory(reportId),
  })
}

/** A report's reminders, for the "Relancé" steps of its timeline (spec
 * §6.3). Public read, dates only. */
export function useReportReminders(reportId: string) {
  return useQuery({
    queryKey: transmissionKeys.reminders(reportId),
    queryFn: () => fetchReportReminders(reportId),
  })
}
