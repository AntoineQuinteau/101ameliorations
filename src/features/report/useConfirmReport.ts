import { useMutation, useQueryClient } from '@tanstack/react-query'
import { confirmReport, unconfirmReport } from '../../api/confirmations'
import { confirmationKeys, reportKeys } from '../../api/queryKeys'
import { useAuth } from '../auth/useAuth'

/** Toggles a confirmation (+1) on a report. Mirrors the current confirmed
 * state (from `useMyConfirmation`) to decide whether to insert or delete. */
export function useConfirmReport(reportId: string, isCurrentlyConfirmed: boolean) {
  const { user } = useAuth()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: () => {
      if (!user) throw new Error('Cannot confirm a report while signed out')
      return isCurrentlyConfirmed
        ? unconfirmReport(reportId, user.id)
        : confirmReport(reportId, user.id)
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: reportKeys.detail(reportId) })
      if (user) {
        void queryClient.invalidateQueries({
          queryKey: confirmationKeys.mine(reportId, user.id),
        })
      }
    },
  })
}
