import { useQuery } from '@tanstack/react-query'
import { fetchStatusHistory } from '../../api/statusChanges'
import { statusChangeKeys } from '../../api/queryKeys'

/** Status history for a report's detail page (spec §6.3). Public read, same
 * as comments — no auth gating needed. */
export function useStatusHistory(reportId: string) {
  return useQuery({
    queryKey: statusChangeKeys.byReport(reportId),
    queryFn: () => fetchStatusHistory(reportId),
  })
}
