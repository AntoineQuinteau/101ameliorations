import { useMutation, useQueryClient } from '@tanstack/react-query'
import { updateReport, type UpdateReportInput } from '../../api/reports'
import { reportKeys, adminReportKeys } from '../../api/queryKeys'

/** Edits a report's category/importance/title/description/proposed solution
 * (spec §6.3 "Modifier" — author while `new`, or moderator/admin). */
export function useUpdateReport(reportId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (input: UpdateReportInput) => updateReport(reportId, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: reportKeys.detail(reportId) })
      // Title/category/importance drive map markers, /me and the duplicates
      // list; the admin table filters and displays them too.
      void queryClient.invalidateQueries({ queryKey: reportKeys.all })
      void queryClient.invalidateQueries({ queryKey: adminReportKeys.all })
    },
  })
}
