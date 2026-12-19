import { useMutation, useQueryClient } from '@tanstack/react-query'
import { changeReportStatus } from '../../api/statusChanges'
import { reportKeys, statusChangeKeys, adminReportKeys } from '../../api/queryKeys'
import type { ReportStatus } from '../../types/report'

/** Changes a report's status, with an optional note (spec §3, §6.3). */
export function useChangeReportStatus(reportId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ toStatus, note }: { toStatus: ReportStatus; note: string | null }) =>
      changeReportStatus(reportId, toStatus, note),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: reportKeys.detail(reportId) })
      void queryClient.invalidateQueries({ queryKey: statusChangeKeys.byReport(reportId) })
      // The map (bbox queries) and /me both show a report's status, and the
      // admin table/triage queue filter on it — all affected by any change.
      void queryClient.invalidateQueries({ queryKey: reportKeys.all })
      void queryClient.invalidateQueries({ queryKey: adminReportKeys.all })
    },
  })
}
