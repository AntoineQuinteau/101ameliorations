import type { QueryClient } from '@tanstack/react-query'
import { reportKeys } from '../../api/queryKeys'
import type { Report } from '../../types/report'

/** The report as the map last loaded it, with when — `reports_in_bbox` returns the same
 * rows as the detail read (`reports_public`), so a report opened from the map can show at
 * once instead of behind a spinner. The most recently fetched copy wins. */
export function findReportInMapCache(
  queryClient: QueryClient,
  reportId: string,
): { report: Report; updatedAt: number } | undefined {
  let found: { report: Report; updatedAt: number } | undefined
  for (const query of queryClient.getQueryCache().findAll({ queryKey: reportKeys.bboxes() })) {
    const report = (query.state.data as Report[] | undefined)?.find((item) => item.id === reportId)
    if (report && (!found || query.state.dataUpdatedAt > found.updatedAt)) {
      found = { report, updatedAt: query.state.dataUpdatedAt }
    }
  }
  return found
}
