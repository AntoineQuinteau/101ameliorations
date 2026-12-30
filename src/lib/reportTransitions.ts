import type { UserRole } from '../types/profile'
import type { ReportStatus } from '../types/report'

// Pure mirror of `can_change_report_status()` (supabase/migrations/
// 20261219150100_report_status_validated_transitions.sql) — the spec §3 graph. Kept as a plain
// module (no React) so it's unit-testable the way the rest of this repo
// tests logic (see src/features/newReport/submitGuard.ts), and so the UI
// never offers a transition the database would refuse. The database is
// still the authority: this only decides what to *show*, not what's
// allowed — every transition the UI triggers goes through the
// change_report_status RPC, which re-checks everything server-side.
//
// Exported for /admin's help tab, which draws the graph from these same
// arrows so the explanation can't drift from what the UI offers.
export const MODERATOR_ARROWS: ReadonlyArray<readonly [ReportStatus, ReportStatus]> = [
  ['new', 'rejected'],
  ['new', 'duplicate'],
  ['new', 'transmitted'],
  ['rejected', 'new'],
  ['duplicate', 'new'],
  ['transmitted', 'new'],
  ['resolved', 'validated'],
  ['resolved', 'in_progress'],
  ['validated', 'resolved'],
  ['validated', 'in_progress'],
]

export const AUTHORITY_ARROWS: ReadonlyArray<readonly [ReportStatus, ReportStatus]> = [
  ['new', 'acknowledged'],
  ['transmitted', 'acknowledged'],
  ['acknowledged', 'in_progress'],
  ['in_progress', 'resolved'],
  ['resolved', 'in_progress'],
]

/** Every status `role` may move a report to, starting from `fromStatus`.
 * Empty for `user` and for any role with no arrow out of `fromStatus`. */
export function allowedNextStatuses(role: UserRole, fromStatus: ReportStatus): ReportStatus[] {
  const arrows: Array<readonly [ReportStatus, ReportStatus]> = []
  if (role === 'moderator' || role === 'admin') arrows.push(...MODERATOR_ARROWS)
  if (role === 'authority' || role === 'admin') arrows.push(...AUTHORITY_ARROWS)
  return arrows.filter(([from]) => from === fromStatus).map(([, to]) => to)
}

/** The statuses a staff member can pick by hand — on the report detail or
 * for a batch — from `fromStatus`: `allowedNextStatuses` without
 * `transmitted`, which is reached only by a transmission (spec §3,
 * transmit_reports()); change_report_status() refuses it. */
export function manualNextStatuses(role: UserRole, fromStatus: ReportStatus): ReportStatus[] {
  return allowedNextStatuses(role, fromStatus).filter((status) => status !== 'transmitted')
}

/** Whether `role` may move a report from `fromStatus` to `toStatus`. */
export function canChangeReportStatus(
  role: UserRole,
  fromStatus: ReportStatus,
  toStatus: ReportStatus,
): boolean {
  return allowedNextStatuses(role, fromStatus).includes(toStatus)
}
