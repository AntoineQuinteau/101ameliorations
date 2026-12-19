import { useEffect } from 'react'
import { useQuery } from '@tanstack/react-query'
import { fetchReportsNearby } from '../../api/reports'
import { reportKeys } from '../../api/queryKeys'
import { Badge } from '../../components/Badge'
import { ErrorMessage } from '../../components/ErrorMessage'
import { Spinner } from '../../components/Spinner'
import { fr } from '../../i18n/fr'
import { statusTone, importanceTone } from '../../lib/reportPresentation'
import { reportCategoryLabel, type Report } from '../../types/report'
import { useAuth } from '../auth/useAuth'

const DUPLICATE_RADIUS_M = 50

export function DuplicatesStep({
  lat,
  lng,
  onSameProblem,
  onDifferentProblem,
  onCancel,
}: {
  lat: number
  lng: number
  onSameProblem: (report: Report) => void
  onDifferentProblem: () => void
  onCancel: () => void
}) {
  const { user } = useAuth()
  const {
    data: nearby = [],
    isLoading,
    isSuccess,
    isError,
    refetch,
  } = useQuery({
    queryKey: reportKeys.nearby(lat, lng, DUPLICATE_RADIUS_M),
    queryFn: () => fetchReportsNearby(lat, lng, DUPLICATE_RADIUS_M),
  })

  // Nothing nearby: skip straight to the form instead of showing an empty step.
  useEffect(() => {
    if (isSuccess && nearby.length === 0) onDifferentProblem()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isSuccess, nearby.length])

  if (isLoading || (isSuccess && nearby.length === 0)) return <Spinner />

  if (isError) {
    return <ErrorMessage message={fr.newReport.duplicates.loadError} onRetry={() => refetch()} />
  }

  return (
    <div className="flex flex-col gap-3">
      <h2 className="text-lg font-semibold text-neutral-900">{fr.newReport.duplicates.title}</h2>
      <p className="text-sm text-neutral-600">{fr.newReport.duplicates.body}</p>

      <ul className="flex flex-col gap-2">
        {nearby.map((report) => {
          const isOwn = Boolean(user) && report.authorId === user?.id
          return (
            <li
              key={report.id}
              className="flex flex-col gap-2 rounded-lg border border-neutral-200 p-3"
            >
              <p className="text-sm font-medium text-neutral-900">{report.title}</p>
              <div className="flex flex-wrap gap-1.5">
                <Badge label={reportCategoryLabel(report)} tone="gray" />
                <Badge
                  label={fr.importanceBadge[report.importance]}
                  tone={importanceTone(report.importance)}
                />
                <Badge label={fr.status[report.status]} tone={statusTone(report.status)} />
              </div>
              {isOwn ? (
                // An author can't confirm their own report (confirmations_insert_self
                // rejects it server-side) — offer the equivalent of "Annuler" instead
                // of a button that would fail.
                <button
                  type="button"
                  onClick={onCancel}
                  className="inline-flex items-center justify-center rounded-md bg-amber-100 px-3 py-2 text-sm font-medium text-amber-800 hover:bg-amber-200"
                >
                  {fr.newReport.duplicates.alreadyMine}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onSameProblem(report)}
                  className="inline-flex items-center justify-center rounded-md bg-teal-700 px-3 py-2 text-sm font-medium text-white hover:bg-teal-800"
                >
                  {fr.newReport.duplicates.sameProblem}
                </button>
              )}
            </li>
          )
        })}
      </ul>

      <div className="flex gap-2">
        <button
          type="button"
          onClick={onCancel}
          className="flex-1 inline-flex items-center justify-center rounded-md border border-neutral-300 px-3 py-2 text-sm font-medium text-neutral-700 hover:bg-neutral-50"
        >
          {fr.newReport.cancel}
        </button>
        <button
          type="button"
          onClick={onDifferentProblem}
          className="flex-1 inline-flex items-center justify-center rounded-md border border-neutral-300 px-3 py-2 text-sm font-medium text-neutral-700 hover:bg-neutral-50"
        >
          {fr.newReport.duplicates.differentProblem}
        </button>
      </div>
    </div>
  )
}
