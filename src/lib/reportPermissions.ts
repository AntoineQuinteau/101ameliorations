import type { UserRole } from '../types/profile'
import type { ReportStatus } from '../types/report'

// Pure mirror of the reports table's UPDATE/DELETE RLS policies
// (reports_update_author_new + reports_update_staff, reports_delete_
// author_or_staff — supabase/migrations/20260907225955_initial_schema.sql,
// 20260915075244_report_lifecycle.sql) and the spec §2/§6.3 permissions
// table. Kept as a plain module (no React) so it's unit-testable the way
// the rest of this repo tests logic (see src/lib/reportTransitions.ts), and
// so the UI never offers an edit or delete the database would refuse. The
// database is still the authority: this only decides what to *show*.

/** Whether `role` may edit a report's category/importance/title/description/
 * proposed solution and manage its photos (spec §6.3: "Modifier ...
 * (auteur si `new`, moderator, admin)"). An `authority` who is also the
 * report's author gets edit rights through `isAuthor` like any other role —
 * `guard_report_authority_columns()` carries the same `author_id = auth.uid()`
 * exemption for editing one's own report — but never for someone else's:
 * an authority may only change status there. */
export function canEditReport(
  role: UserRole | null,
  isAuthor: boolean,
  status: ReportStatus,
): boolean {
  return (isAuthor && status === 'new') || role === 'moderator' || role === 'admin'
}

/** Whether `role` may delete a report outright (spec §2: "Modifier /
 * supprimer son report" for its author while `new`; "... n'importe quel
 * report" for moderator/admin at any status). Mirrors the expression
 * previously inlined in ReportDetailPage — unchanged, just named and
 * testable. Deliberately stricter than reports_delete_author_or_staff
 * (which has no status condition for the author): this is a UI choice, not
 * a database limit. */
export function canDeleteReport(
  role: UserRole | null,
  isAuthor: boolean,
  status: ReportStatus,
): boolean {
  return isAuthor && status === 'new' ? true : role === 'moderator' || role === 'admin'
}

/** Roles allowed into `/admin` (spec §6.6, "rôles ≥ moderator"). Single
 * source of truth for the route guard (`router.tsx`) and for every UI entry
 * point to that page. Not the same set as `isStaff`/`canModerate`, which
 * leave out `authority`. */
export const ADMIN_ROLES: readonly UserRole[] = ['moderator', 'authority', 'admin']

/** Whether `role` may open `/admin`. Only decides what to *show*: the route
 * guard and RLS remain the authority. */
export function canAccessAdmin(role: UserRole | null): boolean {
  return role !== null && ADMIN_ROLES.includes(role)
}
