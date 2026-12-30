import { z } from 'zod'
import { supabase } from '../lib/supabase'
import type { Report } from '../types/report'
import { POINTS_PER_BATCH, reverseGeocodeAddresses } from './geocoding'

// Ids per `in.(...)` filter: 100 UUIDs keep each request URL under 4 KB
// (same limit as src/api/batch.ts).
const IDS_PER_REQUEST = 100

const addressRowSchema = z.object({ id: z.string(), address: z.string().nullable() })

function chunks<T>(items: readonly T[], size: number): T[][] {
  const result: T[][] = []
  for (let start = 0; start < items.length; start += size) {
    result.push(items.slice(start, start + size))
  }
  return result
}

export interface ReportAddresses {
  /** Report id -> address (`''`: no French address near the point). A
   * report missing from the map has no address resolved yet. */
  addresses: Map<string, string>
  /** How many reports still have no resolved address (lookup failed). */
  unresolvedCount: number
}

/** The stored address of each report (`reports.address`, spec §6.6). */
async function fetchStoredAddresses(ids: readonly string[]): Promise<Map<string, string | null>> {
  const pages = await Promise.all(
    chunks(ids, IDS_PER_REQUEST).map(async (chunk) => {
      const { data, error } = await supabase.from('reports').select('id, address').in('id', chunk)
      if (error) throw error
      return data.map((row) => addressRowSchema.parse(row))
    }),
  )
  return new Map(pages.flat().map((row) => [row.id, row.address]))
}

/** The addresses of the given reports for the transmission CSV (spec §6.6).
 * Stored ones are read; the rest (older reports, a failed lookup at
 * creation, a moved point) are reverse geocoded in batch and stored through
 * `fill_report_addresses`, which is also how older reports are backfilled.
 *
 * Never throws: a failed lookup or write leaves those reports out of the
 * map and counts them in `unresolvedCount`, so the export goes on with
 * empty cells and can say so. */
export async function resolveReportAddresses(reports: readonly Report[]): Promise<ReportAddresses> {
  let stored: Map<string, string | null>
  try {
    stored = await fetchStoredAddresses(reports.map((report) => report.id))
  } catch {
    stored = new Map()
  }

  const addresses = new Map<string, string>()
  for (const [id, address] of stored) {
    if (address !== null) addresses.set(id, address)
  }

  const missing = reports.filter((report) => !addresses.has(report.id))
  await Promise.all(
    chunks(missing, POINTS_PER_BATCH).map(async (batch) => {
      let found: Map<string, string>
      try {
        found = await reverseGeocodeAddresses(batch)
      } catch {
        return
      }
      for (const [id, address] of found) addresses.set(id, address)

      const items = batch
        .filter((report) => found.has(report.id))
        .map((report) => ({
          id: report.id,
          lat: report.lat,
          lng: report.lng,
          address: found.get(report.id),
        }))
      if (items.length === 0) return
      // Best effort: the CSV already has the addresses, storing them only
      // saves the next export a lookup.
      await supabase.rpc('fill_report_addresses', { p_items: items }).then(
        () => undefined,
        () => undefined,
      )
    }),
  )

  return {
    addresses,
    unresolvedCount: reports.filter((report) => !addresses.has(report.id)).length,
  }
}
