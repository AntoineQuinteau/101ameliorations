import { fr } from '../i18n/fr'
import { reportCategoryLabel, type ExportReport } from '../types/report'
import { formatNumericDateTime } from './formatDate'

export type CsvValue = string | number | null
type CsvColumnKey = keyof typeof fr.export.csvColumns

/** A CSV column: its French header and how to read its value from a row. */
export interface CsvColumn<Row> {
  header: string
  value: (row: Row) => CsvValue
}

/** A date for a CSV cell (see `formatNumericDateTime`), empty when absent. */
export function optionalDate(isoDate: string | null): string | null {
  return isoDate === null ? null : formatNumericDateTime(isoDate)
}

// French headers and the values as the app displays them (labels rather than
// enum keys, Paris-time dates): this file is meant to be opened by people in
// a spreadsheet. Machine consumers have the GeoJSON export, which keeps the
// raw values.
const COLUMNS: Array<{ key: CsvColumnKey; value: (row: ExportReport) => CsvValue }> = [
  { key: 'ref', value: (row) => row.ref },
  { key: 'id', value: (row) => row.id },
  { key: 'lat', value: (row) => frenchDecimal(row.lat) },
  { key: 'lng', value: (row) => frenchDecimal(row.lng) },
  { key: 'inseeCode', value: (row) => row.inseeCode },
  { key: 'communeName', value: (row) => row.communeName },
  { key: 'epciSiren', value: (row) => row.epciSiren },
  { key: 'epciName', value: (row) => row.epciName },
  { key: 'category', value: (row) => reportCategoryLabel(row) },
  { key: 'importance', value: (row) => fr.importance[row.importance] },
  { key: 'status', value: (row) => fr.status[row.status] },
  { key: 'title', value: (row) => row.title },
  { key: 'description', value: (row) => row.description },
  { key: 'duplicateOf', value: (row) => row.duplicateOf },
  { key: 'duplicateOfRef', value: (row) => row.duplicateOfRef },
  { key: 'confirmationsCount', value: (row) => row.confirmationsCount },
  { key: 'commentsCount', value: (row) => row.commentsCount },
  { key: 'createdAt', value: (row) => formatNumericDateTime(row.createdAt) },
  { key: 'updatedAt', value: (row) => formatNumericDateTime(row.updatedAt) },
  { key: 'resolvedAt', value: (row) => optionalDate(row.resolvedAt) },
]

// French-locale Excel splits a double-clicked CSV on semicolons and reads a
// comma as the decimal mark, so the file follows that convention rather than
// RFC 4180's comma separator.
const SEPARATOR = ';'

/** A coordinate with a decimal comma, as French-locale spreadsheets expect. */
export function frenchDecimal(value: number): string {
  return String(value).replace('.', ',')
}

// Excel guesses Latin-1 for a plain UTF-8 file with no BOM, garbling accented
// French text (titles, descriptions) — this makes it detect UTF-8 instead.
const BOM = '\uFEFF'

function escapeCsvField(value: CsvValue): string {
  if (value === null) return ''
  const text = String(value)
  // RFC 4180 quoting, applied to the separator in use: a field containing it,
  // a quote or a line break is quoted, with embedded quotes doubled.
  if (/["\r\n;]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`
  }
  return text
}

/** Builds a semicolon-separated, BOM-prefixed CSV meant to be opened in a
 * French-locale spreadsheet: shared by the public export (spec §6.7) and the
 * admin's transmission CSV (spec §6.6). */
export function buildCsv<Row>(
  columns: ReadonlyArray<CsvColumn<Row>>,
  rows: readonly Row[],
): string {
  const header = columns.map((column) => escapeCsvField(column.header)).join(SEPARATOR)
  const lines = rows.map((row) =>
    columns.map((column) => escapeCsvField(column.value(row))).join(SEPARATOR),
  )
  return BOM + [header, ...lines].join('\r\n')
}

/** Builds a semicolon-separated CSV from export rows (spec §6.7). */
export function toCsv(rows: ExportReport[]): string {
  return buildCsv(
    COLUMNS.map((column) => ({ header: fr.export.csvColumns[column.key], value: column.value })),
    rows,
  )
}
