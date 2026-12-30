import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { fetchReportsByIds } from '../../api/batch'
import {
  adminReportKeys,
  reportKeys,
  statusChangeKeys,
  transmissionKeys,
} from '../../api/queryKeys'
import {
  fetchTransmissionCandidates,
  fetchTransmissionDates,
  fetchTransmissionRecipients,
  transmitReports,
} from '../../api/transmissions'
import type { Report } from '../../types/report'
import { planTransmission } from './transmission'

/** Where a transmission dialog takes its reports from (spec §6.6): a manual
 * selection, kept as it is, or every candidate of a commune. */
export type TransmissionSource =
  | { kind: 'selection'; reports: readonly Report[] }
  | { kind: 'commune'; inseeCode: string; name: string }

/** What the dialog would send: its source's reports as they are now (a
 * selection's statuses may be stale), sorted by `planTransmission`.
 * Never refetched on its own — no window-focus refetch, no staleness — so
 * the counts the moderator reads only change when they ask ("Recalculer la
 * liste"); the downloaded list is frozen by the dialog anyway. */
export function useTransmissionPlan(source: TransmissionSource, withReminders: boolean) {
  const sourceKey =
    source.kind === 'commune'
      ? `commune:${source.inseeCode}:${withReminders}`
      : `selection:${source.reports
          .map((report) => report.id)
          .sort()
          .join(',')}`
  return useQuery({
    queryKey: transmissionKeys.plan(sourceKey),
    queryFn: async () => {
      const reports =
        source.kind === 'commune'
          ? await fetchTransmissionCandidates(source.inseeCode, withReminders)
          : (await fetchReportsByIds(source.reports.map((report) => report.id))).sort(
              (a, b) => a.number - b.number,
            )
      const dates = await fetchTransmissionDates(
        reports.filter((report) => report.status === 'transmitted').map((report) => report.id),
      )
      return { plan: planTransmission(reports, dates, new Date(), withReminders), dates }
    },
    staleTime: Infinity,
    gcTime: 0,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  })
}

/** The recipients already used for the commune, for the field's suggestions. */
export function useTransmissionRecipients(inseeCode: string | null) {
  return useQuery({
    queryKey: transmissionKeys.recipients(inseeCode ?? ''),
    queryFn: () => fetchTransmissionRecipients(inseeCode ?? ''),
    enabled: inseeCode !== null,
  })
}

/** Records the transmission (spec §4 `transmit_reports`). */
export function useTransmitReports() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({
      ids,
      recipient,
      note,
    }: {
      ids: readonly string[]
      recipient: string
      note: string | null
    }) => transmitReports(ids, recipient, note),
    // Settled, as for a batch status change: a refusal usually means a report
    // changed meanwhile, which every list should then show.
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: reportKeys.all })
      void queryClient.invalidateQueries({ queryKey: adminReportKeys.all })
      void queryClient.invalidateQueries({ queryKey: statusChangeKeys.all })
      void queryClient.invalidateQueries({ queryKey: transmissionKeys.all })
    },
  })
}
