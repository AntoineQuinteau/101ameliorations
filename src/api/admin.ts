import { z } from 'zod'
import { supabase } from '../lib/supabase'
import { reportFromRow, type Report, type ReportCategory, type ReportStatus } from '../types/report'
import { profileFromRow, userRoleSchema, type Profile } from '../types/profile'
import type { UserRole } from '../types/profile'
import { parseReportRefSearch } from '../lib/reportRef'
import { daysAgoIso } from '../utils/formatDate'
import { adminSortOrder, type AdminSort } from '../features/admin/adminFilterParams'

// find_profile_by_email() (unlike a plain `profiles` row) deliberately
// returns only what's needed to act on the account — no created_at, no
// email — so it gets its own schema rather than reusing profileFromRow's,
// which requires created_at.
export const foundProfileSchema = z.object({
  id: z.string(),
  displayName: z.string().nullable(),
  role: userRoleSchema,
  organization: z.string().nullable(),
  canManageCampaigns: z.boolean(),
})
export type FoundProfile = z.infer<typeof foundProfileSchema>

const foundProfileRowSchema = z.object({
  id: z.string(),
  display_name: z.string().nullable(),
  role: userRoleSchema,
  organization: z.string().nullable(),
  can_manage_campaigns: z.boolean(),
})

function foundProfileFromRow(row: unknown): FoundProfile {
  const parsed = foundProfileRowSchema.parse(row)
  return {
    id: parsed.id,
    displayName: parsed.display_name,
    role: parsed.role,
    organization: parsed.organization,
    canManageCampaigns: parsed.can_manage_campaigns,
  }
}

export const ADMIN_PAGE_SIZE = 25

export interface AdminReportFilters {
  status: ReportStatus | null
  category: ReportCategory | null
  /** INSEE code of the report's commune, or null for any commune. */
  inseeCode: string | null
  /** Reports created on or after this ISO date, or null for no lower bound. */
  since: string | null
  /** Case-insensitive substring match against the title; a report reference
   * ("S45783", "45783") also matches the report with that number. */
  searchText: string
}

export interface AdminReportPage {
  reports: Report[]
  totalCount: number
  /** The page actually served — can differ from the requested `page` when
   * the request was out of range (see the PGRST103 handling below). */
  page: number
}

/** The admin table's query (spec §6.6): `reports_public` with the table's
 * filters, search and sort applied. Shared by the paginated table and by
 * "select every result of the filter", so the selection is exactly what the
 * table lists. Reads `reports_public` directly rather than through
 * `reports_in_bbox`: that RPC excludes rejected/duplicate/old-resolved
 * reports, which is exactly what moderation needs to see. */
function filteredAdminReports(
  filters: AdminReportFilters,
  sort: AdminSort,
  options?: { count: 'exact' },
) {
  let query = supabase.from('reports_public').select('*', options)
  for (const [column, ascending] of adminSortOrder(sort)) {
    query = query.order(column, { ascending })
  }

  if (filters.status) query = query.eq('status', filters.status)
  if (filters.category) query = query.eq('category', filters.category)
  if (filters.inseeCode) query = query.eq('insee_code', filters.inseeCode)
  if (filters.since) query = query.gte('created_at', filters.since)
  const searchText = filters.searchText.trim()
  const searchedNumber = parseReportRefSearch(searchText)
  if (searchedNumber !== null) {
    // A reference ("S45783", "45783") finds that report, and still any title
    // containing the text. Safe to interpolate into the `or` filter: the text
    // matched parseReportRefSearch, so it is an optional letter and digits.
    query = query.or(`number.eq.${searchedNumber},title.ilike.%${searchText}%`)
  } else if (searchText.length > 0) {
    query = query.ilike('title', `%${searchText}%`)
  }
  return query
}

/** Paginated, filtered, searchable report listing for `/admin` (spec §6.6).
 * `{ count: 'exact' }` is used instead of a second query for the total: at
 * admin-table volumes (a few thousand rows) this is simpler than maintaining a
 * separate count RPC. */
export async function fetchAdminReports(
  filters: AdminReportFilters,
  sort: AdminSort,
  page: number,
): Promise<AdminReportPage> {
  const query = filteredAdminReports(filters, sort, { count: 'exact' })
  const from = page * ADMIN_PAGE_SIZE
  const { data, error, count } = await query.range(from, from + ADMIN_PAGE_SIZE - 1)
  if (error) {
    // PostgREST rejects a range whose start is beyond the total row count
    // (PGRST103) rather than returning an empty page — a stale or
    // hand-edited `?page=` link would otherwise fail forever, since
    // "Réessayer" repeats the same out-of-range request. Recover by
    // serving page 0 instead; the caller reconciles the URL to the page
    // actually served. Recursion is bounded to depth 1: the recursive call
    // always passes page 0, and the guard requires page > 0.
    if (error.code === 'PGRST103' && page > 0) return fetchAdminReports(filters, sort, 0)
    throw error
  }
  return { reports: data.map(reportFromRow), totalCount: count ?? 0, page }
}

/** Most reports one selection may hold (spec §6.6), the same cap as
 * `change_reports_status()` — and PostgREST's own `max_rows`, so "select
 * every result" is one request. */
export const ADMIN_SELECTION_MAX = 1000

/** Every report the admin table's filters match, in the table's order, for
 * "select every result of the filter" (spec §6.6). The caller only asks when
 * the total is at most `ADMIN_SELECTION_MAX`. */
export async function fetchAdminReportsForSelection(
  filters: AdminReportFilters,
  sort: AdminSort,
): Promise<Report[]> {
  const { data, error } = await filteredAdminReports(filters, sort).range(
    0,
    ADMIN_SELECTION_MAX - 1,
  )
  if (error) throw error
  return data.map(reportFromRow)
}

const reportCommuneRowSchema = z.object({
  insee_code: z.string(),
  commune_name: z.string(),
  reports_count: z.number(),
})

export interface ReportCommune {
  inseeCode: string
  name: string
  reportsCount: number
}

/** The communes that have at least one report, sorted by name — the options
 * of `/admin`'s commune filter (spec §6.6). Through the `report_communes` RPC:
 * the `communes` table lists every commune of the area (over 2,000), most
 * with no report. */
export async function fetchReportCommunes(): Promise<ReportCommune[]> {
  const { data, error } = await supabase.rpc('report_communes')
  if (error) throw error
  return data.map((row: unknown) => {
    const parsed = reportCommuneRowSchema.parse(row)
    return {
      inseeCode: parsed.insee_code,
      name: parsed.commune_name,
      reportsCount: parsed.reports_count,
    }
  })
}

/** Age after which a `new` report lands in the triage queue (spec §6.6). The
 * one definition: the queue, the map badge's count and the copy on `/admin`
 * (`fr.admin.triage.body`/`empty`, which take it as an argument) all use it. */
export const TRIAGE_AGE_DAYS = 7

/** The triage queue's definition — `new` reports older than `TRIAGE_AGE_DAYS`
 * (spec §6.6 "file à trier") — in one place, so the queue and the count shown
 * on the map can't drift apart. Public read (same RLS as the rest of
 * reports_public); this app only surfaces it to staff. Takes the select as
 * arguments because the two callers want different columns and options. */
function triageQuery(columns: string, options?: { count: 'exact'; head: true }) {
  return supabase
    .from('reports_public')
    .select(columns, options)
    .eq('status', 'new')
    .lt('created_at', daysAgoIso(TRIAGE_AGE_DAYS))
}

/** Reports stuck in `new` for more than `TRIAGE_AGE_DAYS` days, oldest first. */
export async function fetchTriageQueue(): Promise<Report[]> {
  const { data, error } = await triageQuery('*').order('created_at', { ascending: true })
  if (error) throw error
  return data.map(reportFromRow)
}

/** Size of the same queue, without fetching its rows: a head-only count, for
 * the map's staff shortcut badge. */
export async function fetchTriageCount(): Promise<number> {
  const { count, error } = await triageQuery('id', { count: 'exact', head: true })
  if (error) throw error
  return count ?? 0
}

/** Finds a profile by its account email, for `/admin`'s role management
 * (spec §6.6, admin only) via the `find_profile_by_email` RPC — the email
 * itself lives in `auth.users`, unreachable from the client directly.
 * Returns `null` when no account matches. */
export async function findProfileByEmail(email: string): Promise<FoundProfile | null> {
  const { data, error } = await supabase.rpc('find_profile_by_email', { email })
  if (error) throw error
  return data[0] ? foundProfileFromRow(data[0]) : null
}

/** Updates a profile's role, organization and campaign right (admin only —
 * `profiles_update_admin` grants this unrestricted; `profiles_guard_role`
 * additionally allows only an admin to touch either column at all). */
export async function updateProfileRoleAndOrganization(
  profileId: string,
  role: UserRole,
  organization: string | null,
  canManageCampaigns: boolean,
): Promise<Profile> {
  const { data, error } = await supabase
    .from('profiles')
    .update({ role, organization, can_manage_campaigns: canManageCampaigns })
    .eq('id', profileId)
    .select('*')
    .single()
  if (error) throw error
  return profileFromRow(data)
}
