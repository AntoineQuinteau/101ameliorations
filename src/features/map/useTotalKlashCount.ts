import { useQuery } from '@tanstack/react-query'
import { fetchTotalKlashCount } from '../../api/klashes'
import { klashKeys } from '../../api/queryKeys'

/** Total number of reported klashs, for the map's counter. Independent of the
 * viewport and the filters. Kept fresh for a few minutes: the figure moves
 * slowly, and the user's own changes invalidate it through `klashKeys.all`. */
export function useTotalKlashCount() {
  return useQuery({
    queryKey: klashKeys.totalCount(),
    queryFn: fetchTotalKlashCount,
    staleTime: 5 * 60_000,
  })
}
