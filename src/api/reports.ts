import { supabase } from '../lib/supabase'
import type { Bbox } from '../utils/bbox'
import {
  reportFromRow,
  type Report,
  type ReportCategory,
  type ReportImportance,
} from '../types/report'
import { reverseGeocodeAddress } from './geocoding'
import { removeReportPhotoObjects } from './reportPhotos'

/** Reports visible in a map viewport, via the `reports_in_bbox` RPC (already excludes
 * rejected/duplicate and resolved-over-90-days — see the migration). */
export async function fetchReportsInBbox(bbox: Bbox): Promise<Report[]> {
  const { data, error } = await supabase.rpc('reports_in_bbox', {
    min_lat: bbox.minLat,
    min_lng: bbox.minLng,
    max_lat: bbox.maxLat,
    max_lng: bbox.maxLng,
  })
  if (error) throw error
  return data.map(reportFromRow)
}

/** Total number of reports ever made across the whole service area, for the
 * map's counter (spec §6.1): every status but rejected and duplicate, resolved
 * ones included whatever their age. A head-only exact count — no rows travel. */
export async function fetchTotalReportCount(): Promise<number> {
  const { count, error } = await supabase
    .from('reports')
    .select('id', { count: 'exact', head: true })
    .not('status', 'in', '(rejected,duplicate)')
  if (error) throw error
  return count ?? 0
}

/** A single report for the detail page, or `null` if it doesn't exist (or isn't visible
 * to the current viewer under RLS). */
export async function fetchReportById(id: string): Promise<Report | null> {
  const { data, error } = await supabase
    .from('reports_public')
    .select('*')
    .eq('id', id)
    .maybeSingle()
  if (error) throw error
  return data ? reportFromRow(data) : null
}

/** A single report by its short public number (the `/s45783` detail URL), or `null`
 * if no visible report has it. */
export async function fetchReportByNumber(number: number): Promise<Report | null> {
  const { data, error } = await supabase
    .from('reports_public')
    .select('*')
    .eq('number', number)
    .maybeSingle()
  if (error) throw error
  return data ? reportFromRow(data) : null
}

/** Active reports within `radiusM` metres of a point, for duplicate detection
 * (spec §6.2 step 2). Excludes rejected/duplicate and resolved-over-30-days,
 * per the `reports_nearby` RPC. */
export async function fetchReportsNearby(
  lat: number,
  lng: number,
  radiusM: number,
): Promise<Report[]> {
  const { data, error } = await supabase.rpc('reports_nearby', {
    origin_lat: lat,
    origin_lng: lng,
    radius_m: radiusM,
  })
  if (error) throw error
  return data.map(reportFromRow)
}

export interface CreateReportInput {
  lat: number
  lng: number
  category: ReportCategory
  categoryOther: string | null
  importance: ReportImportance
  title: string
  description: string | null
  proposedSolution: string | null
}

/** Creates a report via the `create_report` RPC (builds the PostGIS point
 * server-side and hands back the row shaped like `reports_public`, since a
 * plain insert on `reports` can do neither — see the migration).
 *
 * The report's postal address (spec §6.6) is reverse geocoded first and
 * stored with it. A failed lookup (bounded by a short timeout) never blocks
 * the creation: the address stays unresolved and the transmission CSV
 * export resolves it later. */
export async function createReport(input: CreateReportInput): Promise<Report> {
  const address = await reverseGeocodeAddress(input.lat, input.lng)
  const { data, error } = await supabase.rpc('create_report', {
    lat: input.lat,
    lng: input.lng,
    category: input.category,
    importance: input.importance,
    title: input.title,
    // The generated type has `description: string` (gen_types doesn't mark a
    // plain `text` SQL parameter as nullable), but the column and the RPC's
    // plpgsql body both accept null — the DB, not this type, is authoritative.
    // Same reasoning for category_other and proposed_solution below.
    description: input.description as string,
    category_other: input.categoryOther as string,
    proposed_solution: input.proposedSolution as string,
    // Omitted rather than null when the lookup failed: the RPC's default.
    ...(address === null ? {} : { address }),
  })
  if (error) throw error
  return reportFromRow(data)
}

export interface UpdateReportInput {
  category: ReportCategory
  categoryOther: string | null
  importance: ReportImportance
  title: string
  description: string | null
  proposedSolution: string | null
}

/** Updates a report's editable fields (spec §6.3 "Modifier"): category,
 * importance, title, description, proposed solution — never position or
 * status, which have their own dedicated paths (create_report builds the
 * PostGIS point; change_report_status is the only way status moves).
 *
 * Writes to the `reports` table directly, not the `reports_public` view
 * (the view joins `profiles`, isn't auto-updatable, and exposes lat/lng
 * instead of the `location` column). `UpdateReportInput` names exactly the
 * six editable columns — never spread a whole `Report` here, or
 * `guard_report_system_columns` rejects the write for touching
 * author_id/created_at/the counters.
 *
 * RLS (reports_update_author_new / reports_update_staff) turns a forbidden
 * update into a silent 0-row no-op, not an error — e.g. an author whose
 * report left `new` mid-edit. `.select('id')` plus this length check is what
 * turns that into a reported failure instead of a false "saved". */
export async function updateReport(id: string, input: UpdateReportInput): Promise<Report | null> {
  const { data, error } = await supabase
    .from('reports')
    .update({
      category: input.category,
      category_other: input.categoryOther,
      importance: input.importance,
      title: input.title,
      description: input.description,
      proposed_solution: input.proposedSolution,
    })
    .eq('id', id)
    .select('id')

  if (error) throw error
  if (data.length === 0) throw new Error('report update not permitted')

  // The table row doesn't carry lat/lng or the author_* columns
  // reportFromRow expects — re-read through the public view instead. By
  // this point the update already committed (data.length > 0 above), so a
  // null re-read is not a failed save — e.g. the report's author profile
  // disappeared mid-account-anonymisation, dropping the row out of
  // reports_public's inner join on profiles. Resolving with null rather
  // than throwing matters: nothing downstream reads this function's
  // return value (useUpdateReport and ReportDetailPage's onSuccess both
  // only react to success vs. failure), so throwing here would report a
  // committed edit as a failed one — mapUpdateReportError has no way to
  // tell "saved, couldn't confirm" apart from "rejected" once it's
  // reached as a mutation error either way.
  return await fetchReportById(id)
}

/** Deletes a report. Allowed for its own author while `new`, or for staff
 * (`reports_delete_author_or_staff`); this app only ever calls it from
 * the detail page's role-gated action bar. Deleting the row cascades report_photos,
 * confirmations, comments and status_changes in the database.
 *
 * The Storage objects have to be removed first, from here: they are not
 * reachable from SQL (Supabase rejects direct deletes on storage.objects),
 * so a trigger cannot do it. Their removal is best-effort — if it fails,
 * the report is still deleted rather than becoming undeletable, leaving
 * unreferenced objects behind, which is the pre-existing known gap. */
export async function deleteReport(id: string): Promise<void> {
  try {
    await removeReportPhotoObjects(id)
  } catch {
    // Deliberately swallowed: see the docblock above.
  }

  const { error } = await supabase.from('reports').delete().eq('id', id)
  if (error) throw error
}

/** Looks up a report author's email, for `moderator`/`authority`/`admin` to
 * recontact them (spec §2 line 39) via the `get_report_author_contact` RPC —
 * the email itself lives in `auth.users`, unreachable from the client
 * directly. Every call is journalised server-side (an
 * `author_contact_lookups` row), which is why this is never called eagerly
 * on page load: only from an explicit "voir l'email de l'auteur" action, so
 * opening a report's page alone never logs a lookup. */
export async function getReportAuthorContact(reportId: string): Promise<string> {
  const { data, error } = await supabase.rpc('get_report_author_contact', { report_id: reportId })
  if (error) throw error
  return data
}
