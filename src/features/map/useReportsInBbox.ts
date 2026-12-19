import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { fetchReportsInBbox } from '../../api/reports'
import { reportKeys } from '../../api/queryKeys'
import { clampBbox, expandBbox, roundBbox, type Bbox } from '../../utils/bbox'

/** Loads reports for a map viewport. The viewport is padded 25% and rounded to 2 decimals
 * before becoming the query key/argument: small pans reuse the same cache entry (no
 * refetch, no flicker) and data is preloaded slightly beyond what's visible.
 *
 * `serviceArea` is required, not defaulted, so every caller must pass the runtime value
 * from `useServiceArea()` — there is no way to silently fall back to importing the
 * stale compile-time constant here. */
export function useReportsInBbox(viewportBbox: Bbox | null, serviceArea: Bbox) {
  const queryBbox = viewportBbox
    ? clampBbox(roundBbox(expandBbox(viewportBbox, 0.25), 2), serviceArea)
    : null

  return useQuery({
    queryKey: queryBbox ? reportKeys.bbox(queryBbox) : reportKeys.all,
    queryFn: () => fetchReportsInBbox(queryBbox!),
    enabled: queryBbox !== null,
    placeholderData: keepPreviousData,
  })
}
