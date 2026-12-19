import { useQuery } from '@tanstack/react-query'
import { fetchMyConfirmation } from '../../api/confirmations'
import { confirmationKeys } from '../../api/queryKeys'
import { useAuth } from '../auth/useAuth'

/** Whether the signed-in user has already confirmed the given report. `false`
 * (not loading) while signed out, since there's nothing to confirm as. */
export function useMyConfirmation(reportId: string) {
  const { user } = useAuth()

  return useQuery({
    queryKey: confirmationKeys.mine(reportId, user?.id ?? ''),
    queryFn: () => fetchMyConfirmation(reportId, user!.id),
    enabled: Boolean(user) && Boolean(reportId),
  })
}
