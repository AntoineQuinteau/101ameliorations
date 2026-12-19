import { useQuery } from '@tanstack/react-query'
import { Navigate, useLocation } from 'react-router-dom'
import { fetchReportById } from '../../api/reports'
import { reportKeys } from '../../api/queryKeys'
import { reportPath } from '../../lib/reportRef'
import { ReportLoadState } from './ReportDetail'
import { ReportPageHeader } from './ReportDetailPage'

/** The old `/k/:id` detail URL (uuid), still found in links shared before reports had a
 * short reference: redirects to the report's `/s<number>` (spec §6.3). The Worker already
 * answers a fresh request with a 301; this covers in-app navigation and a Worker that
 * couldn't resolve the report. Until then — or if the report doesn't exist — it shows the
 * detail page's own spinner, error or "not found". */
export function LegacyReportRedirect({ reportId }: { reportId: string }) {
  const { search, hash, state } = useLocation()
  const {
    data: report,
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: reportKeys.detail(reportId),
    queryFn: () => fetchReportById(reportId),
  })

  if (report) {
    return <Navigate to={`${reportPath(report.number)}${search}${hash}`} replace state={state} />
  }
  return (
    <div className="mx-auto max-w-xl px-4 py-4">
      <ReportPageHeader />
      <ReportLoadState isLoading={isLoading} isError={isError} onRetry={() => void refetch()} />
    </div>
  )
}
