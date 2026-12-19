import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { fetchReportsByAuthor } from '../../api/myReports'
import { reportKeys } from '../../api/queryKeys'
import { Badge } from '../../components/Badge'
import { ErrorMessage } from '../../components/ErrorMessage'
import { Spinner } from '../../components/Spinner'
import { fr } from '../../i18n/fr'
import { reportPath } from '../../lib/reportRef'
import { statusTone } from '../../lib/reportPresentation'
import { formatDate } from '../../utils/formatDate'

export function MyReportList({ userId }: { userId: string }) {
  const {
    data: reports,
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: reportKeys.byAuthor(userId),
    queryFn: () => fetchReportsByAuthor(userId),
  })

  if (isLoading) return <Spinner />
  if (isError) return <ErrorMessage message={fr.me.loadError} onRetry={() => refetch()} />

  if (!reports || reports.length === 0) {
    return (
      <div className="mt-2 flex flex-col items-center gap-2 rounded-xl bg-white p-6 text-center shadow-lg ring-1 ring-black/5">
        <p className="text-sm text-neutral-500">{fr.me.myReportsEmpty}</p>
        <Link to="/" className="text-sm font-medium text-teal-700 hover:underline">
          {fr.me.myReportsEmptyCta}
        </Link>
      </div>
    )
  }

  return (
    <ul className="flex flex-col gap-2">
      {reports.map((report) => (
        <li key={report.id}>
          <Link
            to={reportPath(report.number)}
            className="flex items-center justify-between gap-3 rounded-xl bg-white p-3 shadow-lg ring-1 ring-black/5 hover:bg-neutral-50"
          >
            <div className="flex min-w-0 flex-col gap-1">
              <span className="text-sm font-medium break-words text-neutral-900">
                {report.title}
              </span>
              <span className="text-xs text-neutral-500">{formatDate(report.createdAt)}</span>
            </div>
            <Badge label={fr.status[report.status]} tone={statusTone(report.status)} />
          </Link>
        </li>
      ))}
    </ul>
  )
}
