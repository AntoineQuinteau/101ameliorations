import { supabase } from '../lib/supabase'
import { exportReportFromRow, type ExportReport } from '../types/report'

// PostgREST's own row cap (supabase/config.toml: `max_rows = 1000`) forces
// pagination regardless of what we ask for, so this just names that number
// rather than guessing at a different page size.
const EXPORT_PAGE_SIZE = 1000

// Guards against an unbounded loop if something (a bug here, a future RLS
// change) ever makes every page look "full". At this cap the export would
// already cover 500k reports — far beyond anything this app will ever hold.
const MAX_PAGES = 500

const EXPORT_COLUMNS =
  'id, number, lat, lng, insee_code, commune_name, epci_siren, epci_name, category, category_other, importance, status, title, description, duplicate_of, duplicate_of_number, confirmations_count, comments_count, created_at, updated_at, resolved_at'

/** Fetches every report for the public export (spec §6.7), paginating over
 * `reports_public` rather than a dedicated RPC — the view is already
 * `select`-granted to `anon`, and PostgREST's own row cap forces pagination
 * either way. Columns are projected explicitly to exclude every author
 * column the view carries (`author_id`, `author_display_name`,
 * `author_organization`, `author_role`): the export must carry no personal
 * data, and `reportFromRow`/`Report` require those columns, so this uses the
 * narrower `exportReportFromRow`/`ExportReport` pair instead.
 *
 * `onProgress` is called after each page with the running total, so the UI
 * can show something better than a static spinner while a large export
 * downloads. */
export async function fetchAllReportsForExport(
  onProgress?: (loadedCount: number) => void,
): Promise<ExportReport[]> {
  const rows: ExportReport[] = []

  for (let page = 0; page < MAX_PAGES; page++) {
    const from = page * EXPORT_PAGE_SIZE
    const { data, error } = await supabase
      .from('reports_public')
      .select(EXPORT_COLUMNS)
      .order('created_at', { ascending: false })
      .range(from, from + EXPORT_PAGE_SIZE - 1)
    if (error) throw error

    rows.push(...data.map(exportReportFromRow))
    onProgress?.(rows.length)

    if (data.length < EXPORT_PAGE_SIZE) break
  }

  return rows
}
