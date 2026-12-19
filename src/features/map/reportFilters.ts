import { z } from 'zod'
import {
  reportCategorySchema,
  reportImportanceSchema,
  reportStatusSchema,
  type Report,
  type ReportCategory,
  type ReportStatus,
  type ReportImportance,
} from '../../types/report'

// A rolling window, not a date: a preset stored as the date it resolved to
// on the day it was picked stops matching its own chip the next day, and a
// shared "last 7 days" link would freeze on the sender's date.
export const reportPeriodSchema = z.enum(['7d', '30d', '90d'])
export type ReportPeriod = z.infer<typeof reportPeriodSchema>
export const PERIOD_DAYS: Record<ReportPeriod, number> = { '7d': 7, '30d': 30, '90d': 90 }
export const ALL_PERIODS: ReportPeriod[] = [...reportPeriodSchema.options]

export interface ReportFilters {
  /** Each list narrows the map to its members; an empty list means "no
   * restriction" (everything shown), which is also the default. */
  categories: ReportCategory[]
  importances: ReportImportance[]
  statuses: ReportStatus[]
  /** Only reports created within this rolling window, or `null` for no lower
   * bound. */
  period: ReportPeriod | null
}

// reports_in_bbox never returns rejected/duplicate reports (see the
// migration), so the map only offers the statuses it can actually show: a
// chip for either of those would toggle nothing.
export const mapStatusSchema = reportStatusSchema.exclude(['rejected', 'duplicate'])
export const MAP_STATUSES: ReportStatus[] = [...mapStatusSchema.options]
// Derived from the zod schema rather than listed by hand, so a category
// added there (the source of truth) doesn't also need updating here.
export const ALL_CATEGORIES: ReportCategory[] = [...reportCategorySchema.options]
export const ALL_IMPORTANCES: ReportImportance[] = [...reportImportanceSchema.options]

export const defaultFilters: ReportFilters = {
  categories: [],
  importances: [],
  statuses: [],
  period: null,
}

/** Whether `filters` is exactly the default, i.e. nothing is narrowed — what
 * the "filters active" badge and the reset button's enabled state hang on. */
export function isDefaultFilters(filters: ReportFilters): boolean {
  return (
    filters.categories.length === 0 &&
    filters.importances.length === 0 &&
    filters.statuses.length === 0 &&
    filters.period === null
  )
}

/** The ISO date (yyyy-mm-dd, UTC) `days` before `now`: the period filter is a
 * day-granularity choice, so the cutoff is a date, not a full timestamp. */
function daysAgoIsoDate(days: number, now: Date): string {
  const date = new Date(now)
  date.setUTCDate(date.getUTCDate() - days)
  return date.toISOString().slice(0, 10)
}

/** Applies every active filter to a list of reports already loaded for the
 * viewport (client-side: see the migration's plan for why — the seeded
 * volume doesn't justify a server round trip per filter change). */
export function applyFilters(
  reports: Report[],
  filters: ReportFilters,
  now: Date = new Date(),
): Report[] {
  const createdAfter = filters.period ? daysAgoIsoDate(PERIOD_DAYS[filters.period], now) : null
  return reports.filter((report) => {
    if (filters.categories.length > 0 && !filters.categories.includes(report.category)) return false
    if (filters.importances.length > 0 && !filters.importances.includes(report.importance)) {
      return false
    }
    if (filters.statuses.length > 0 && !filters.statuses.includes(report.status)) return false
    if (createdAfter && report.createdAt < createdAfter) return false
    return true
  })
}
