import { fr } from '../i18n/fr'
import { reportCategoryLabel, type ExportReport } from '../types/report'
import { formatNumericDateTime } from './formatDate'

type CsvValue = string | number | null
type CsvColumnKey = keyof typeof fr.export.csvColumns

function optionalDate(isoDate: string | null): string | null {
  return isoDate === null ? null : formatNumericDateTime(isoDate)
}

// French headers and the values as the app displays them (labels rather than
// enum keys, Paris-time dates): this file is meant to be opened by people in
// a spreadsheet. Machine consumers have the GeoJSON export, which keeps the
// raw values.
const COLUMNS: Array<{ key: CsvColumnKey; value: (row: ExportReport) => CsvValue }> = [
  { key: 'id', value: (row) => row.id },
  { key: 'lat', value: (row) => row.lat },
  { key: 'lng', value: (row) => row.lng },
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
  { key: 'confirmationsCount', value: (row) => row.confirmationsCount },
  { key: 'commentsCount', value: (row) => row.commentsCount },
  { key: 'createdAt', value: (row) => formatNumericDateTime(row.createdAt) },
  { key: 'updatedAt', value: (row) => formatNumericDateTime(row.updatedAt) },
  { key: 'resolvedAt', value: (row) => optionalDate(row.resolvedAt) },
]

// Excel guesses Latin-1 for a plain UTF-8 file with no BOM, garbling accented
// French text (titles, descriptions) — this makes it detect UTF-8 instead.
const BOM = '\uFEFF'

function escapeCsvField(value: CsvValue): string {
  if (value === null) return ''
  const text = String(value)
  // RFC 4180: a field containing a comma, quote or line break must be
  // quoted, with embedded quotes doubled.
  if (/["\r\n,]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`
  }
  return text
}

/** Builds an RFC 4180 CSV from export rows (spec §6.7). */
export function toCsv(rows: ExportReport[]): string {
  const header = COLUMNS.map((column) => escapeCsvField(fr.export.csvColumns[column.key])).join(',')
  const lines = rows.map((row) =>
    COLUMNS.map((column) => escapeCsvField(column.value(row))).join(','),
  )
  return BOM + [header, ...lines].join('\r\n')
}
