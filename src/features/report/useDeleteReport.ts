import { useMutation, useQueryClient } from '@tanstack/react-query'
import { deleteReport } from '../../api/reports'
import { reportKeys, adminReportKeys } from '../../api/queryKeys'

/** Deletes a report (author while `new`, or staff — spec §2). Invalidates
 * every report list (map bbox, /me, /admin) since the deleted report could
 * appear in any of them. */
export function useDeleteReport() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: string) => deleteReport(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: reportKeys.all })
      void queryClient.invalidateQueries({ queryKey: adminReportKeys.all })
    },
  })
}
