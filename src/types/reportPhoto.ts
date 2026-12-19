import { z } from 'zod'

export const reportPhotoSchema = z.object({
  id: z.string(),
  reportId: z.string(),
  authorId: z.string(),
  storagePath: z.string(),
  width: z.number().nullable(),
  height: z.number().nullable(),
  createdAt: z.string(),
})
export type ReportPhoto = z.infer<typeof reportPhotoSchema>

// Raw shape returned by Supabase (snake_case). report_photos is a plain
// table, so these columns are only nullable where the schema allows it
// (width/height).
const reportPhotoRowSchema = z.object({
  id: z.string(),
  report_id: z.string(),
  author_id: z.string(),
  storage_path: z.string(),
  width: z.number().nullable(),
  height: z.number().nullable(),
  created_at: z.string(),
})

/** Validates and maps one raw `report_photos` row into the app's `ReportPhoto` shape. */
export function reportPhotoFromRow(row: unknown): ReportPhoto {
  const parsed = reportPhotoRowSchema.parse(row)
  return {
    id: parsed.id,
    reportId: parsed.report_id,
    authorId: parsed.author_id,
    storagePath: parsed.storage_path,
    width: parsed.width,
    height: parsed.height,
    createdAt: parsed.created_at,
  }
}
