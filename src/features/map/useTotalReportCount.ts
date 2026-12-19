import { useQuery } from '@tanstack/react-query'
import { fetchTotalReportCount } from '../../api/reports'
import { reportKeys } from '../../api/queryKeys'

/** Total number of reports, for the map's counter. Independent of the
 * viewport and the filters. Kept fresh for a few minutes: the figure moves
 * slowly, and the user's own changes invalidate it through `reportKeys.all`. */
export function useTotalReportCount() {
  return useQuery({
    queryKey: reportKeys.totalCount(),
    queryFn: fetchTotalReportCount,
    staleTime: 5 * 60_000,
  })
}
