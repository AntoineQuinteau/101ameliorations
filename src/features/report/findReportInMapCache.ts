import type { QueryClient } from '@tanstack/react-query'
import { reportKeys } from '../../api/queryKeys'
import type { Report } from '../../types/report'

/** Which report to look for: by its uuid, or by its short public number (the
 * `/s45783` detail URL). */
export type ReportLookup = { id: string } | { number: number }

function matches(report: Report, lookup: ReportLookup): boolean {
  return 'id' in lookup ? report.id === lookup.id : report.number === lookup.number
}

/** The report as the map last loaded it, with when — `reports_in_bbox` returns the same
 * rows as the detail read (`reports_public`), so a report opened from the map can show at
 * once instead of behind a spinner. The most recently fetched copy wins. */
export function findReportInMapCache(
  queryClient: QueryClient,
  lookup: ReportLookup,
): { report: Report; updatedAt: number } | undefined {
  let found: { report: Report; updatedAt: number } | undefined
  for (const query of queryClient.getQueryCache().findAll({ queryKey: reportKeys.bboxes() })) {
    const report = (query.state.data as Report[] | undefined)?.find((item) => matches(item, lookup))
    if (report && (!found || query.state.dataUpdatedAt > found.updatedAt)) {
      found = { report, updatedAt: query.state.dataUpdatedAt }
    }
  }
  return found
}
