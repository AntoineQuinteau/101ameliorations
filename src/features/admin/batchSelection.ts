import type { AdminReportFilters } from '../../api/admin'
import { allowedNextStatuses, canChangeReportStatus } from '../../lib/reportTransitions'
import type { UserRole } from '../../types/profile'
import { reportStatusSchema, type Report, type ReportStatus } from '../../types/report'
import type { AdminSort } from './adminFilterParams'

/** Identifies the table's filters and sort. The selection belongs to one
 * value of it and is dropped when it changes (spec §6.6: "La sélection est
 * effacée quand un filtre ou le tri change"); the page is left out, so
 * paging keeps it. */
export function selectionKey(filters: AdminReportFilters, sort: AdminSort): string {
  return JSON.stringify([filters, sort.sort, sort.direction])
}

/** The statuses the batch "Changer le statut" menu offers (spec §6.6): every
 * status `role` may move at least one selected report to, in the enum's
 * order (the lifecycle's), so the menu reads the same whatever the selection. */
export function batchTargetStatuses(
  role: UserRole,
  reports: ReadonlyArray<Pick<Report, 'status'>>,
): ReportStatus[] {
  const targets = new Set<ReportStatus>()
  for (const status of new Set(reports.map((report) => report.status))) {
    for (const target of allowedNextStatuses(role, status)) targets.add(target)
  }
  return reportStatusSchema.options.filter((status) => targets.has(status))
}

/** Splits a selection for a batch change to `toStatus` (spec §6.6): the
 * reports `role` may move there, and those it may not, which are listed
 * apart and left out of the request rather than silently skipped. */
export function splitByTransition<T extends Pick<Report, 'status'>>(
  role: UserRole,
  reports: readonly T[],
  toStatus: ReportStatus,
): { eligible: T[]; excluded: T[] } {
  const eligible: T[] = []
  const excluded: T[] = []
  for (const report of reports) {
    if (canChangeReportStatus(role, report.status, toStatus)) eligible.push(report)
    else excluded.push(report)
  }
  return { eligible, excluded }
}
