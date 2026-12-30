import type { TransmissionCsvExtras } from '../../api/batch'
import { fr } from '../../i18n/fr'
import { formatReportRef, reportPath } from '../../lib/reportRef'
import { reportCategoryLabel, type Report } from '../../types/report'
import { buildCsv, frenchDecimal, optionalDate, type CsvColumn } from '../../utils/csv'
import { formatNumericDateTime } from '../../utils/formatDate'

/** One line of the transmission CSV: a report and what the CSV adds to it. */
export interface TransmissionCsvRow {
  report: Report
  extras: TransmissionCsvExtras
  /** House number and street (`reports.address`); `null` or `''` give an
   * empty cell (not resolved, or no French address near the point). */
  address: string | null
}

type ColumnKey = keyof typeof fr.admin.transmissionCsv.columns

/** The transmission CSV's columns, in the spec's order (§6.6): made to be
 * read by an authority, so labels rather than enum keys, and no personal
 * data (no author column). The link to the report page stands in for the
 * photos, which it shows up to date with the history and comments. The
 * column order is the key order of `fr.admin.transmissionCsv.columns`. */
function columns(siteOrigin: string): Array<CsvColumn<TransmissionCsvRow>> {
  const values: Record<ColumnKey, CsvColumn<TransmissionCsvRow>['value']> = {
    ref: ({ report }) => formatReportRef(report.number),
    link: ({ report }) => `${siteOrigin}${reportPath(report.number)}`,
    address: ({ address }) => address || null,
    createdAt: ({ report }) => formatNumericDateTime(report.createdAt),
    commune: ({ report }) => report.communeName,
    category: ({ report }) => reportCategoryLabel(report),
    importance: ({ report }) => fr.importance[report.importance],
    title: ({ report }) => report.title,
    description: ({ report }) => report.description,
    proposedSolution: ({ report }) => report.proposedSolution,
    lat: ({ report }) => frenchDecimal(report.lat),
    lng: ({ report }) => frenchDecimal(report.lng),
    confirmationsCount: ({ report }) => report.confirmationsCount,
    photosCount: ({ extras }) => extras.photosCount,
    status: ({ report }) => fr.status[report.status],
    firstTransmittedAt: ({ extras }) => optionalDate(extras.firstTransmittedAt),
    lastTransmittedAt: ({ extras }) => optionalDate(extras.lastTransmittedAt),
  }
  return (Object.keys(fr.admin.transmissionCsv.columns) as ColumnKey[]).map((key) => ({
    header: fr.admin.transmissionCsv.columns[key],
    value: values[key],
  }))
}

/** Builds the transmission CSV (spec §6.6), also used to export a selection.
 * `siteOrigin` prefixes the report links ("https://101ameliorations.org"). */
export function toTransmissionCsv(rows: readonly TransmissionCsvRow[], siteOrigin: string): string {
  return buildCsv(columns(siteOrigin), rows)
}

/** "Saint-Jean-de-Luz" -> "saint-jean-de-luz", "Bidart / Ahetze" -> "bidart-ahetze". */
function fileNameSegment(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

/** `101ameliorations-{commune}-{YYYY-MM-DD}.csv` (spec §6.6). The commune is
 * the reports' own when they all share one, and a generic word otherwise
 * (several communes, or reports outside any known commune). */
export function transmissionCsvFileName(reports: readonly Report[], date: Date): string {
  const communes = new Set(reports.map((report) => report.communeName))
  const [onlyCommune] = communes
  const segment = communes.size === 1 && onlyCommune ? fileNameSegment(onlyCommune) : ''
  const commune = segment || fr.admin.transmissionCsv.fileNameMixedCommunes
  return `101ameliorations-${commune}-${date.toISOString().slice(0, 10)}.csv`
}
