import { keepPreviousData, useQuery } from '@tanstack/react-query'
import {
  fetchAdminReports,
  fetchReportCommunes,
  fetchTriageCount,
  fetchTriageQueue,
  type AdminReportFilters,
} from '../../api/admin'
import type { AdminSort } from './adminFilterParams'
import { adminReportKeys } from '../../api/queryKeys'

function filtersKey(filters: AdminReportFilters): string {
  return JSON.stringify(filters)
}

/** Paginated, filtered report listing for the admin table (spec §6.6). */
export function useAdminReports(filters: AdminReportFilters, sort: AdminSort, page: number) {
  return useQuery({
    queryKey: adminReportKeys.list(filtersKey(filters), `${sort.sort}:${sort.direction}`, page),
    queryFn: () => fetchAdminReports(filters, sort, page),
    // Keeps the table mounted while a new sort/filter/page loads, so a
    // header activated from the keyboard keeps its focus.
    placeholderData: keepPreviousData,
  })
}

/** The communes that have reports, for the table's commune filter. Kept
 * under `adminReportKeys.all` with no stale time of its own: the list only
 * changes when a report lands in a new commune. */
export function useReportCommunes() {
  return useQuery({
    queryKey: adminReportKeys.communes(),
    queryFn: fetchReportCommunes,
  })
}

/** The "à trier" queue: reports `new` for more than 7 days (spec §6.6). */
export function useTriageQueue() {
  return useQuery({
    queryKey: adminReportKeys.triage(),
    queryFn: fetchTriageQueue,
  })
}

/** How many reports are in the "à trier" queue, without loading them. `enabled`
 * lets the map's staff shortcut keep the query idle when it isn't shown. */
export function useTriageCount({ enabled }: { enabled: boolean }) {
  return useQuery({
    queryKey: adminReportKeys.triageCount(),
    queryFn: fetchTriageCount,
    enabled,
  })
}
