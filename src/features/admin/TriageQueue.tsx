import { TRIAGE_AGE_DAYS } from '../../api/admin'
import { ErrorMessage } from '../../components/ErrorMessage'
import { Spinner } from '../../components/Spinner'
import { fr } from '../../i18n/fr'
import { formatReportRef } from '../../lib/reportRef'
import { formatDate } from '../../utils/formatDate'
import { AdminReportCardLink } from './AdminReportCardLink'
import { useTriageQueue } from './useAdminReports'

function ageInDays(createdAt: string): number {
  return Math.floor((Date.now() - new Date(createdAt).getTime()) / (24 * 60 * 60 * 1000))
}

/** "À trier" queue (spec §6.6): reports `new` for more than `TRIAGE_AGE_DAYS` days, with no
 * moderator/authority action yet. Self-contained, like StatusHistory/
 * CommentList: owns its own query and loading/error/empty states. */
export function TriageQueue() {
  const { data: reports, isLoading, isError, refetch } = useTriageQueue()

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-neutral-500">{fr.admin.triage.body(TRIAGE_AGE_DAYS)}</p>

      {isLoading && <Spinner />}
      {isError && <ErrorMessage message={fr.admin.triage.loadError} onRetry={() => refetch()} />}

      {reports && reports.length === 0 && (
        <p className="text-sm text-neutral-500">{fr.admin.triage.empty(TRIAGE_AGE_DAYS)}</p>
      )}

      {reports && reports.length > 0 && (
        <ul className="flex flex-col gap-2">
          {reports.map((report) => (
            <li key={report.id}>
              <AdminReportCardLink
                reportNumber={report.number}
                className="items-center justify-between gap-3"
              >
                <div className="flex min-w-0 flex-col gap-1">
                  <span className="text-sm font-medium break-words text-neutral-900">
                    {report.title}
                  </span>
                  <span className="text-xs text-neutral-500">
                    {formatReportRef(report.number)} · {formatDate(report.createdAt)}
                  </span>
                </div>
                <span className="shrink-0 text-xs whitespace-nowrap text-neutral-500">
                  {fr.admin.triage.ageInDays(ageInDays(report.createdAt))}
                </span>
              </AdminReportCardLink>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
