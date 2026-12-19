import { useQuery } from '@tanstack/react-query'
import { fetchTotalReportCount } from '../../api/klashes'
import { klashKeys } from '../../api/queryKeys'

/** Total number of reports, for the map's counter. Independent of the
 * viewport and the filters. Kept fresh for a few minutes: the figure moves
 * slowly, and the user's own changes invalidate it through `klashKeys.all`. */
export function useTotalReportCount() {
  return useQuery({
    queryKey: klashKeys.totalCount(),
    queryFn: fetchTotalReportCount,
    staleTime: 5 * 60_000,
  })
}
