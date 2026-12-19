import { supabase } from '../lib/supabase'
import { reportPhotoFromRow, type ReportPhoto } from '../types/reportPhoto'
import type { CompressedPhoto } from '../utils/photoCompression'

// The only place the bucket name is spelled out — every other file works
// with a report_photos.storage_path that's already relative to this bucket.
// Still "klash": a Storage bucket id can't be renamed in place (it is part
// of every stored object's key), see the rename_klash_to_report migration.
const PHOTOS_BUCKET = 'klash-photos'

/** Photos for a report, oldest first (upload order), for the detail page
 * gallery (spec §6.3). */
export async function fetchReportPhotos(reportId: string): Promise<ReportPhoto[]> {
  const { data, error } = await supabase
    .from('report_photos')
    .select('*')
    .eq('report_id', reportId)
    .order('created_at', { ascending: true })
  if (error) throw error
  return data.map(reportPhotoFromRow)
}

/** Public URL for a stored photo. `storagePath` is relative to the
 * klash-photos bucket (e.g. `{report_id}/{uuid}.jpg`), never prefixed with
 * the bucket name itself. */
export function reportPhotoPublicUrl(storagePath: string): string {
  const {
    data: { publicUrl },
  } = supabase.storage.from(PHOTOS_BUCKET).getPublicUrl(storagePath)
  return publicUrl
}

/** Uploads one already-compressed photo to Storage and records it in
 * `report_photos` (spec §6.2 step 4: insert report, then upload photos, then
 * insert report_photos rows). If the row insert fails after a successful
 * upload, the orphaned object is removed so a failed photo doesn't silently
 * leave unreferenced storage behind. */
export async function uploadReportPhoto(
  reportId: string,
  authorId: string,
  photo: CompressedPhoto,
): Promise<ReportPhoto> {
  const storagePath = `${reportId}/${crypto.randomUUID()}.jpg`

  const { error: uploadError } = await supabase.storage
    .from(PHOTOS_BUCKET)
    .upload(storagePath, photo.file, { contentType: photo.file.type || 'image/jpeg' })
  if (uploadError) throw uploadError

  const { data, error: insertError } = await supabase
    .from('report_photos')
    .insert({
      report_id: reportId,
      author_id: authorId,
      storage_path: storagePath,
      width: photo.width,
      height: photo.height,
    })
    .select('*')
    .single()

  if (insertError) {
    await supabase.storage.from(PHOTOS_BUCKET).remove([storagePath])
    throw insertError
  }

  return reportPhotoFromRow(data)
}

/** Deletes one photo from the edit form (spec §6.3 "Modifier"): the report's
 * own author, the photo's own author, or staff (report_photos_delete_author_
 * or_staff — supabase/migrations/20260922090000_report_edit_photos.sql).
 *
 * Object first, row second. This used to be the other way round, but the
 * storage.objects DELETE policy's own-uploader branch reads report_photos
 * (matching this row's storage_path and author_id) to authorise the object
 * delete — deleting the row first makes that branch permanently
 * unreachable, since by the time the object delete runs the row it needs
 * to read is already gone. Object-first keeps the row available for that
 * check. This is safe because the table and storage DELETE policies are
 * kept structurally symmetric on purpose (same three branches, same
 * conditions on both sides): whatever grants the object delete also
 * grants the row delete, so an object succeeding here should not leave a
 * row that then fails. The one thing this doesn't close is a narrow
 * TOCTOU race — the report's status changing between these two network
 * calls — which no ordering choice eliminates without a single atomic
 * RPC; out of scope here.
 *
 * The object removal is still best-effort (errors swallowed): if it's
 * refused, the row delete below will be refused too under the same
 * symmetric policies, so nothing is deleted and the length check reports
 * it — the same "RLS turns a forbidden delete into a silent 0-row no-op,
 * not an error" case removeReportPhotoObjects documents. */
export async function deleteReportPhoto(
  photo: Pick<ReportPhoto, 'id' | 'storagePath'>,
): Promise<void> {
  await supabase.storage.from(PHOTOS_BUCKET).remove([photo.storagePath])

  const { data, error } = await supabase
    .from('report_photos')
    .delete()
    .eq('id', photo.id)
    .select('id')
  if (error) throw error
  if (data.length === 0) throw new Error('photo delete not permitted')
}

/** Removes every Storage object belonging to a report, for use just before
 * deleting the report itself (deleting the row cascades its `report_photos`
 * rows, but Storage objects are not reachable from SQL: Supabase guards
 * `storage.objects` with a trigger that rejects direct deletes and demands
 * the Storage API — see
 * supabase/migrations/20260916001117_drop_report_photo_objects_trigger.sql).
 *
 * Best-effort by design: a failure here is reported to the caller, which
 * deletes the report anyway rather than leaving a report nobody can remove
 * because its photos are stuck. Leftover objects are unreferenced, not
 * user-visible. */
export async function removeReportPhotoObjects(reportId: string): Promise<void> {
  const photos = await fetchReportPhotos(reportId)
  if (photos.length === 0) return

  const { error } = await supabase.storage
    .from(PHOTOS_BUCKET)
    .remove(photos.map((photo) => photo.storagePath))
  if (error) throw error
}
