import { z } from 'zod'
import { supabase } from '../lib/supabase'
import { reportFromRow, type Report, type ReportStatus } from '../types/report'
import { fetchTransmissionDates, type TransmissionDates } from './transmissions'

// Ids per `in.(...)` filter. PostgREST reads filters from the URL, and 1,000
// UUIDs (37 characters each) would make a request line too long for the
// proxies in front of it; 100 keeps each URL under 4 KB.
const IDS_PER_REQUEST = 100

function chunks<T>(items: readonly T[], size: number): T[][] {
  const result: T[][] = []
  for (let start = 0; start < items.length; start += size) {
    result.push(items.slice(start, start + size))
  }
  return result
}

/** The current state of the given reports, for refreshing a selection whose
 * statuses may be stale (spec §6.6: a refused batch). Reports deleted since
 * are simply absent. */
export async function fetchReportsByIds(ids: readonly string[]): Promise<Report[]> {
  const pages = await Promise.all(
    chunks(ids, IDS_PER_REQUEST).map(async (chunk) => {
      const { data, error } = await supabase.from('reports_public').select('*').in('id', chunk)
      if (error) throw error
      return data.map(reportFromRow)
    }),
  )
  return pages.flat()
}

/** Moves every given report to `toStatus`, with one common optional note
 * (spec §4, §6.6), through the `change_reports_status` RPC: one transaction,
 * all or nothing, each report checked and historised like a single change.
 * Returns how many reports changed. */
export async function changeReportsStatus(
  ids: readonly string[],
  toStatus: ReportStatus,
  note: string | null,
): Promise<number> {
  const { data, error } = await supabase.rpc('change_reports_status', {
    report_ids: [...ids],
    to_status: toStatus,
    // Same cast as changeReportStatus (src/api/statusChanges.ts): the
    // generated type has no null for a `default null` parameter, which the
    // RPC accepts.
    note: note as string | undefined,
  })
  if (error) throw error
  return data
}

// Reports per request for the photo counts below: PostgREST silently caps a
// response at 1,000 rows (supabase/config.toml `max_rows`), and 50 reports
// with at most 12 photos each stay well under it.
const REPORTS_PER_PHOTOS_REQUEST = 50

const photoRowSchema = z.object({ report_id: z.string() })

export interface TransmissionCsvExtras extends TransmissionDates {
  photosCount: number
}

/** What the transmission CSV (spec §6.6) needs beyond a `reports_public` row:
 * each report's photo count, and its first and last transmission dates from
 * the transmission log. Both are public reads. */
export async function fetchTransmissionCsvExtras(
  ids: readonly string[],
): Promise<Map<string, TransmissionCsvExtras>> {
  const photoCounts = new Map<string, number>(ids.map((id) => [id, 0]))
  const [dates] = await Promise.all([
    fetchTransmissionDates(ids),
    ...chunks(ids, REPORTS_PER_PHOTOS_REQUEST).map(async (chunk) => {
      const { data, error } = await supabase
        .from('report_photos')
        .select('report_id')
        .in('report_id', chunk)
      if (error) throw error
      for (const row of data) {
        const id = photoRowSchema.parse(row).report_id
        photoCounts.set(id, (photoCounts.get(id) ?? 0) + 1)
      }
    }),
  ])
  return new Map(
    ids.map((id) => [
      id,
      {
        photosCount: photoCounts.get(id) ?? 0,
        firstTransmittedAt: dates.get(id)?.firstTransmittedAt ?? null,
        lastTransmittedAt: dates.get(id)?.lastTransmittedAt ?? null,
      },
    ]),
  )
}
