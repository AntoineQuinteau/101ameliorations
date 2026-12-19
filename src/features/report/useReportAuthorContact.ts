import { useMutation } from '@tanstack/react-query'
import { getReportAuthorContact } from '../../api/reports'

/** Looks up a report author's email (spec §2, moderator/authority/admin
 * only). Modelled as a mutation rather than a query, deliberately: every
 * call is journalised server-side (`get_report_author_contact`'s audit
 * trail), so this must only ever run in response to an explicit "voir
 * l'email de l'auteur" click — a query could refetch on window focus or
 * remount and silently log a lookup nobody asked for. */
export function useReportAuthorContact() {
  return useMutation({
    mutationFn: (reportId: string) => getReportAuthorContact(reportId),
  })
}
