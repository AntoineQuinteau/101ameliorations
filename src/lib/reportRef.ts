/** Short public reference of a report (spec §4 "Référence courte"): the
 * database's `reports.number`, always shown, exported and shared with an "S"
 * prefix — "S45783" — so no spreadsheet ever reads it as a number. The detail
 * URL is the same reference in lowercase: `/s45783` (spec §6.3). */

// Up to 15 digits stays within Number.MAX_SAFE_INTEGER, and far beyond any
// number this app will ever attribute.
const MAX_DIGITS = 15

/** "S45783" */
export function formatReportRef(number: number): string {
  return `S${number}`
}

/** "/s45783", the detail route of a report. */
export function reportPath(number: number): string {
  return `/s${number}`
}

/** Reads the `:reportRef` path segment of a detail URL. `canonical` is false
 * for a segment that names a report but not in its canonical spelling
 * (`S45783`, `s045783`), which the route redirects to `reportPath(number)`.
 * Returns null when the segment isn't a report reference at all. */
export function parseReportPathSegment(
  segment: string,
): { number: number; canonical: boolean } | null {
  const match = new RegExp(`^[sS](\\d{1,${MAX_DIGITS}})$`).exec(segment)
  if (!match) return null
  const number = Number(match[1])
  return { number, canonical: segment === `s${number}` }
}

/** The report number a search text names, for the admin search (spec §6.6):
 * "S45783", "s45783" or "45783", surrounding spaces ignored. Null otherwise. */
export function parseReportRefSearch(text: string): number | null {
  const match = new RegExp(`^[sS]?(\\d{1,${MAX_DIGITS}})$`).exec(text.trim())
  return match ? Number(match[1]) : null
}
