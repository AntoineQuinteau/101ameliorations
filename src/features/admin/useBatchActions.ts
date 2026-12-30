import { useMutation, useQueryClient } from '@tanstack/react-query'
import { fetchAdminReportsForSelection, type AdminReportFilters } from '../../api/admin'
import { changeReportsStatus, fetchTransmissionCsvExtras } from '../../api/batch'
import { adminReportKeys, reportKeys, statusChangeKeys } from '../../api/queryKeys'
import { resolveReportAddresses } from '../../api/reportAddresses'
import type { Report, ReportStatus } from '../../types/report'
import { downloadTextFile } from '../../utils/download'
import type { AdminSort } from './adminFilterParams'
import { toTransmissionCsv, transmissionCsvFileName } from './transmissionCsv'

/** Loads every report the table's filters match, for "select every result
 * of the filter" (spec §6.6). A mutation rather than a query: it runs on a
 * click, and its result becomes the selection, not cached data. */
export function useSelectAllResults() {
  return useMutation({
    mutationFn: ({ filters, sort }: { filters: AdminReportFilters; sort: AdminSort }) =>
      fetchAdminReportsForSelection(filters, sort),
  })
}

/** Moves a selection to one status, all or nothing (spec §6.6). */
export function useBatchStatusChange() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      ids,
      toStatus,
      note,
    }: {
      ids: readonly string[]
      toStatus: ReportStatus
      note: string | null
    }) => changeReportsStatus(ids, toStatus, note),
    // Settled rather than success: a refused batch changes nothing, but it is
    // usually refused because a report changed in the meantime, which the
    // lists should then show.
    onSettled: () => {
      // Statuses show on the map, the detail pages, /me, the admin table and
      // the triage queue, and every changed report gains a history row.
      void queryClient.invalidateQueries({ queryKey: reportKeys.all })
      void queryClient.invalidateQueries({ queryKey: adminReportKeys.all })
      void queryClient.invalidateQueries({ queryKey: statusChangeKeys.all })
    },
  })
}

/** Downloads `reports` as the transmission CSV (spec §6.6). Lines in
 * reference order, the order an authority would look a report up in.
 * Returns how many reports were left without an address: a failed address
 * lookup never blocks the download, its cells stay empty and the caller
 * says how many. */
export async function downloadTransmissionCsv(
  reports: readonly Report[],
): Promise<{ unresolvedAddressCount: number }> {
  const sorted = [...reports].sort((a, b) => a.number - b.number)
  const [extras, { addresses, unresolvedCount }] = await Promise.all([
    fetchTransmissionCsvExtras(sorted.map((report) => report.id)),
    resolveReportAddresses(sorted),
  ])
  const rows = sorted.map((report) => {
    const reportExtras = extras.get(report.id)
    if (!reportExtras) throw new Error(`missing CSV extras for report ${report.id}`)
    return { report, extras: reportExtras, address: addresses.get(report.id) ?? null }
  })
  downloadTextFile(
    transmissionCsvFileName(sorted, new Date()),
    'text/csv;charset=utf-8',
    toTransmissionCsv(rows, window.location.origin),
  )
  return { unresolvedAddressCount: unresolvedCount }
}

/** Downloads the selection as the transmission CSV, without changing any
 * status. */
export function useSelectionExport() {
  return useMutation({ mutationFn: downloadTransmissionCsv })
}
