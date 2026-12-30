import { z } from 'zod'
import { Constants, type Database } from './database'
import { userRoleSchema } from './profile'
import { fr } from '../i18n/fr'
import { formatReportRef } from '../lib/reportRef'

// zod schemas for the database enums, so report objects coming back from
// Supabase can be validated, not just cast. Importance and status are built
// from the generated enums (src/types/database.ts, generated from
// supabase/migrations): the Postgres type is the single source of truth.
// The category list keeps a hand-written display order, see below.
// Display order of the categories (picker, filters), which is not the enum
// order: 'category_7' ("Autre") stays last although 'category_8' was added
// after it, and a Postgres enum cannot be reordered. A new category is placed
// here by hand; the checks below make the typecheck fail (and a unit test
// too) when this list and the database enum disagree in either direction.
export const CATEGORY_DISPLAY_ORDER = [
  'category_1',
  'category_2',
  'category_3',
  'category_4',
  'category_5',
  'category_6',
  'category_8',
  'category_7',
] as const

type DatabaseCategory = Database['public']['Enums']['report_category']
type Assert<T extends true> = T
export type CategoriesAllListed = Assert<
  [Exclude<DatabaseCategory, (typeof CATEGORY_DISPLAY_ORDER)[number]>] extends [never]
    ? true
    : false
>
export type CategoriesAllKnown = Assert<
  [Exclude<(typeof CATEGORY_DISPLAY_ORDER)[number], DatabaseCategory>] extends [never]
    ? true
    : false
>

export const reportCategorySchema = z.enum(CATEGORY_DISPLAY_ORDER)
export type ReportCategory = z.infer<typeof reportCategorySchema>

// The special "Autre (préciser)" category: the only one paired with a
// free-text categoryOther, and the one kept last in the picker regardless of
// where new categories are inserted above.
export const CATEGORY_OTHER: ReportCategory = 'category_7'

export const reportImportanceSchema = z.enum(Constants.public.Enums.report_importance)
export type ReportImportance = z.infer<typeof reportImportanceSchema>

export const reportStatusSchema = z.enum(Constants.public.Enums.report_status)
export type ReportStatus = z.infer<typeof reportStatusSchema>

// `reports_public` (and the `reports_in_bbox` RPC built on it) is a Postgres
// view. The generated types infer its nullability from the underlying
// columns (author_id, category, etc. come from NOT NULL columns, joined on
// their primary key), but that inference belongs to the typegen, not to a
// contract: this schema asserts the shape at the boundary instead of
// trusting the generated type everywhere the data is used.
export const reportSchema = z.object({
  id: z.string(),
  /** Short public number, shown as "S45783" (see src/lib/reportRef.ts). */
  number: z.number(),
  authorId: z.string(),
  lat: z.number(),
  lng: z.number(),
  category: reportCategorySchema,
  categoryOther: z.string().nullable(),
  importance: reportImportanceSchema,
  status: reportStatusSchema,
  title: z.string(),
  description: z.string().nullable(),
  proposedSolution: z.string().nullable(),
  duplicateOf: z.string().nullable(),
  duplicateOfNumber: z.number().nullable(),
  confirmationsCount: z.number(),
  commentsCount: z.number(),
  createdAt: z.string(),
  updatedAt: z.string(),
  resolvedAt: z.string().nullable(),
  /** INSEE code of the commune the report is in, null outside the service
   * area's communes. */
  inseeCode: z.string().nullable(),
  communeName: z.string().nullable(),
  authorDisplayName: z.string().nullable(),
  authorOrganization: z.string().nullable(),
  authorRole: userRoleSchema,
})
export type Report = z.infer<typeof reportSchema>

// Raw shape returned by Supabase (snake_case).
// `reportFromRow` below maps and validates it into `Report`.
const reportRowSchema = z.object({
  id: z.string(),
  number: z.number(),
  author_id: z.string(),
  lat: z.number(),
  lng: z.number(),
  category: reportCategorySchema,
  category_other: z.string().nullable(),
  importance: reportImportanceSchema,
  status: reportStatusSchema,
  title: z.string(),
  description: z.string().nullable(),
  proposed_solution: z.string().nullable(),
  duplicate_of: z.string().nullable(),
  duplicate_of_number: z.number().nullable(),
  confirmations_count: z.number(),
  comments_count: z.number(),
  created_at: z.string(),
  updated_at: z.string(),
  resolved_at: z.string().nullable(),
  // Optional: rows read before the column was selected everywhere stay valid.
  insee_code: z.string().nullish(),
  commune_name: z.string().nullable(),
  author_display_name: z.string().nullable(),
  author_organization: z.string().nullable(),
  author_role: userRoleSchema,
})

/** Validates and maps one raw `reports_public` row into the app's `Report` shape. */
export function reportFromRow(row: unknown): Report {
  const parsed = reportRowSchema.parse(row)
  return {
    id: parsed.id,
    number: parsed.number,
    authorId: parsed.author_id,
    lat: parsed.lat,
    lng: parsed.lng,
    category: parsed.category,
    categoryOther: parsed.category_other,
    importance: parsed.importance,
    status: parsed.status,
    title: parsed.title,
    description: parsed.description,
    proposedSolution: parsed.proposed_solution,
    duplicateOf: parsed.duplicate_of,
    duplicateOfNumber: parsed.duplicate_of_number,
    confirmationsCount: parsed.confirmations_count,
    commentsCount: parsed.comments_count,
    createdAt: parsed.created_at,
    updatedAt: parsed.updated_at,
    resolvedAt: parsed.resolved_at,
    inseeCode: parsed.insee_code ?? null,
    communeName: parsed.commune_name,
    authorDisplayName: parsed.author_display_name,
    authorOrganization: parsed.author_organization,
    authorRole: parsed.author_role,
  }
}

// Row shape for the public export (spec §6.7): the same `reports_public`
// view, but selected without any author column — `reportFromRow` above can't
// be reused for it, since `reportRowSchema` requires `author_id`/`author_role`
// to be present. A separate, narrower schema is the same pattern
// `foundProfileRowSchema` uses in src/api/admin.ts for the same reason.
const exportReportRowSchema = z.object({
  id: z.string(),
  number: z.number(),
  lat: z.number(),
  lng: z.number(),
  insee_code: z.string().nullable(),
  commune_name: z.string().nullable(),
  epci_siren: z.string().nullable(),
  epci_name: z.string().nullable(),
  category: reportCategorySchema,
  category_other: z.string().nullable(),
  importance: reportImportanceSchema,
  status: reportStatusSchema,
  title: z.string(),
  description: z.string().nullable(),
  duplicate_of: z.string().nullable(),
  duplicate_of_number: z.number().nullable(),
  confirmations_count: z.number(),
  comments_count: z.number(),
  created_at: z.string(),
  updated_at: z.string(),
  resolved_at: z.string().nullable(),
})

// `ref`/`duplicateOfRef` carry the formatted reference ("S45783"), never the
// bare number: in a spreadsheet the letter keeps the column text (spec §6.7).
export const exportReportSchema = z.object({
  ref: z.string(),
  id: z.string(),
  lat: z.number(),
  lng: z.number(),
  inseeCode: z.string().nullable(),
  communeName: z.string().nullable(),
  epciSiren: z.string().nullable(),
  epciName: z.string().nullable(),
  category: reportCategorySchema,
  categoryOther: z.string().nullable(),
  importance: reportImportanceSchema,
  status: reportStatusSchema,
  title: z.string(),
  description: z.string().nullable(),
  duplicateOf: z.string().nullable(),
  duplicateOfRef: z.string().nullable(),
  confirmationsCount: z.number(),
  commentsCount: z.number(),
  createdAt: z.string(),
  updatedAt: z.string(),
  resolvedAt: z.string().nullable(),
})
export type ExportReport = z.infer<typeof exportReportSchema>

/** Validates and maps one raw export row (no author columns) into `ExportReport`. */
export function exportReportFromRow(row: unknown): ExportReport {
  const parsed = exportReportRowSchema.parse(row)
  return {
    ref: formatReportRef(parsed.number),
    id: parsed.id,
    lat: parsed.lat,
    lng: parsed.lng,
    inseeCode: parsed.insee_code,
    communeName: parsed.commune_name,
    epciSiren: parsed.epci_siren,
    epciName: parsed.epci_name,
    category: parsed.category,
    categoryOther: parsed.category_other,
    importance: parsed.importance,
    status: parsed.status,
    title: parsed.title,
    description: parsed.description,
    duplicateOf: parsed.duplicate_of,
    duplicateOfRef:
      parsed.duplicate_of_number === null ? null : formatReportRef(parsed.duplicate_of_number),
    confirmationsCount: parsed.confirmations_count,
    commentsCount: parsed.comments_count,
    createdAt: parsed.created_at,
    updatedAt: parsed.updated_at,
    resolvedAt: parsed.resolved_at,
  }
}

/** The category label to display for a report: the reporter's own precision for
 * 'category_7' ("Autre (préciser)") when there is one, the fixed i18n label
 * otherwise. Centralises the rule so every badge (map, detail, duplicates, admin)
 * renders it the same way. */
export function reportCategoryLabel(report: Pick<Report, 'category' | 'categoryOther'>): string {
  if (report.category === CATEGORY_OTHER && report.categoryOther) return report.categoryOther
  return fr.category[report.category]
}
