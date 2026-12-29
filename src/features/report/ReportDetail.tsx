import { useEffect, useState, type ReactNode } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { fetchReportById, fetchReportByNumber } from '../../api/reports'
import { reportKeys } from '../../api/queryKeys'
import { Badge } from '../../components/Badge'
import { ErrorMessage } from '../../components/ErrorMessage'
import { Spinner } from '../../components/Spinner'
import { fr } from '../../i18n/fr'
import { canDeleteReport, canEditReport } from '../../lib/reportPermissions'
import { displayActor, statusTone, importanceTone } from '../../lib/reportPresentation'
import { formatReportRef, reportPath } from '../../lib/reportRef'
import { allowedNextStatuses } from '../../lib/reportTransitions'
import { reportCategoryLabel, type ReportStatus } from '../../types/report'
import type { NewReportForm } from '../newReport/newReportSchemas'
import { formatDate } from '../../utils/formatDate'
import { useAuth } from '../auth/useAuth'
import { useRole } from '../auth/useRole'
import { ChangeStatusForm } from './ChangeStatusForm'
import { CommentList } from './CommentList'
import { EditReportForm } from './EditReportForm'
import { findReportInMapCache } from './findReportInMapCache'
import { ReportMiniMap } from './ReportMiniMap'
import { ReportPhotoGallery } from './ReportPhotoGallery'
import { ReportRefCopy } from './ReportRefCopy'
import { REPORT_OVERLAY_STATE } from './reportOverlay'
import { StatusHistory } from './StatusHistory'
import { useChangeReportStatus } from './useChangeReportStatus'
import { useConfirmReport } from './useConfirmReport'
import { useDeleteReport } from './useDeleteReport'
import { useReportAuthorContact } from './useReportAuthorContact'
import { useMyConfirmation } from './useMyConfirmation'
import { useShareReport } from './useShareReport'
import { useUpdateReport } from './useUpdateReport'
import { Check, MapPin } from 'lucide-react'

/** Maps an updateReport failure to a French message: RLS turns a forbidden
 * edit (e.g. the report left `new` mid-edit) into a distinguishable 'report
 * update not permitted' error rather than a generic one — see updateReport's
 * docblock — so that case gets its own, more informative message. */
function mapUpdateReportError(error: unknown): string {
  const message = error instanceof Error ? error.message : ''
  return message.includes('report update not permitted')
    ? fr.detail.edit.forbiddenError
    : fr.detail.edit.submitError
}

interface ReportDetailProps {
  /** Rendered at the top of the content (the page's back link row). Omitted in the modal. */
  header?: ReactNode
  /** Called once the report has actually been deleted. */
  onDeleted: () => void
  /** True inside the map modal: in-content report links must stay in the modal. */
  inOverlay?: boolean
}

function ReportNotFound() {
  return (
    <div className="mt-6 text-center">
      <h1 className="text-lg font-semibold text-neutral-900">{fr.detail.notFoundTitle}</h1>
      <p className="mt-1 text-sm text-neutral-500">{fr.detail.notFoundBody}</p>
    </div>
  )
}

/** Spinner, load error or "not found" for a report read that has no report to show. */
export function ReportLoadState({
  isLoading,
  isError,
  onRetry,
}: {
  isLoading: boolean
  isError: boolean
  onRetry: () => void
}) {
  if (isLoading) return <Spinner />
  if (isError) return <ErrorMessage message={fr.detail.loadError} onRetry={onRetry} />
  return <ReportNotFound />
}

/** Report detail (spec §6.3) for the `/s<number>` URL, shared by the full page
 * (`ReportDetailPage`) and the modal over the map (`ReportDetailModal`). Resolves the
 * short number to the report, then hands over to the uuid-keyed content, which every
 * other report query (photos, comments, confirmations, history) is keyed by. Opened
 * from the map, the report is already in the map's cache and shows at once. */
export function ReportDetail({
  reportNumber,
  ...props
}: ReportDetailProps & { reportNumber: number }) {
  const queryClient = useQueryClient()
  const {
    data: report,
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: reportKeys.byNumber(reportNumber),
    queryFn: async () => {
      const found = await fetchReportByNumber(reportNumber)
      // Seeds the content's own uuid-keyed read, so it doesn't repeat this one.
      if (found) queryClient.setQueryData(reportKeys.detail(found.id), found)
      return found
    },
    initialData: () => findReportInMapCache(queryClient, { number: reportNumber })?.report,
    initialDataUpdatedAt: () =>
      findReportInMapCache(queryClient, { number: reportNumber })?.updatedAt,
  })

  if (report) return <ReportDetailContent reportId={report.id} {...props} />
  return (
    <div className="mx-auto max-w-xl px-4 py-4">
      {props.header}
      <ReportLoadState isLoading={isLoading} isError={isError} onRetry={() => void refetch()} />
    </div>
  )
}

/** Report detail content: read-only content, the confirm (+1) button, comments, the
 * status history and the role-gated actions (change status, edit, delete). From `lg` up
 * it widens to two columns — report content and status timeline on the left, comments
 * on the right — in CSS only; DOM order is the mobile order. Edit mode, loading and
 * not-found stay a single narrow column. */
function ReportDetailContent({
  reportId,
  header,
  onDeleted,
  inOverlay = false,
}: ReportDetailProps & { reportId: string }) {
  const { user } = useAuth()
  const { role } = useRole()
  const queryClient = useQueryClient()
  const [isChangingStatus, setIsChangingStatus] = useState(false)
  const [isEditing, setIsEditing] = useState(false)
  const [editFeedback, setEditFeedback] = useState<'saved' | null>(null)

  const {
    data: report,
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: reportKeys.detail(reportId),
    queryFn: () => fetchReportById(reportId),
    // Opened from the map, the report is already in its cache: start from that
    // copy, dated as it is, so it refetches here only once stale.
    initialData: () => findReportInMapCache(queryClient, { id: reportId })?.report,
    initialDataUpdatedAt: () => findReportInMapCache(queryClient, { id: reportId })?.updatedAt,
  })

  // ReportDetailPage stays mounted across a navigation from one report to
  // another on this same route — including its own "duplicate of" link to
  // the original's /s<number> — so none of this component's useState resets
  // on its own. Without this, editing and saving report A leaves
  // editFeedback/isEditing/isChangingStatus set when the user clicks
  // through to report B: "Modifications enregistrées." would show for a
  // report never touched, and worse, a still-open EditReportForm would stay
  // mounted with its value state still initialised from report A while its
  // onSubmit now targets report B's id. Resetting isEditing also unmounts
  // EditReportForm, clearing its own internal state for free.
  useEffect(() => {
    setIsEditing(false)
    setEditFeedback(null)
    setIsChangingStatus(false)
  }, [reportId])

  const { data: hasConfirmed = false } = useMyConfirmation(reportId)
  const confirmMutation = useConfirmReport(reportId, hasConfirmed)
  const changeStatusMutation = useChangeReportStatus(reportId)
  const updateMutation = useUpdateReport(reportId)
  const deleteMutation = useDeleteReport()
  const { share, feedback: shareFeedback } = useShareReport(report)
  const authorContactMutation = useReportAuthorContact()
  const isAuthor = Boolean(user) && user?.id === report?.authorId
  const canDelete = report ? canDeleteReport(role, isAuthor, report.status) : false
  const canEdit = report ? canEditReport(role, isAuthor, report.status) : false
  const canSeeAuthorContact = role === 'moderator' || role === 'authority' || role === 'admin'
  const nextStatuses = role && report ? allowedNextStatuses(role, report.status) : []

  function handleChangeStatus(toStatus: ReportStatus, note: string | null) {
    changeStatusMutation.mutate({ toStatus, note }, { onSuccess: () => setIsChangingStatus(false) })
  }

  function handleSaveEdit(form: NewReportForm) {
    updateMutation.mutate(form, {
      onSuccess: () => {
        setIsEditing(false)
        setEditFeedback('saved')
      },
    })
  }

  function handleDelete() {
    if (!report || !window.confirm(fr.detail.deleteReportConfirm)) return
    // Navigate only once the delete has actually succeeded. Navigating
    // first unmounts this page and with it the mutation, so the request
    // never completed and any failure was invisible — the report silently
    // stayed put. (MePage navigates before signOut() for the opposite
    // reason: signOut lives on the auth context, which outlives the page.)
    deleteMutation.mutate(report.id, {
      onSuccess: () => onDeleted(),
    })
  }

  return (
    <div className={`mx-auto max-w-xl px-4 py-4 ${report && !isEditing ? 'lg:max-w-5xl' : ''}`}>
      {header}

      {isLoading && <Spinner />}

      {isError && <ErrorMessage message={fr.detail.loadError} onRetry={() => refetch()} />}

      {!isLoading && !isError && !report && <ReportNotFound />}

      {report && isEditing && (
        <div className="mt-4">
          <EditReportForm
            report={report}
            isSubmitting={updateMutation.isPending}
            submitErrorMessage={
              updateMutation.isError ? mapUpdateReportError(updateMutation.error) : null
            }
            onSubmit={handleSaveEdit}
            onCancel={() => setIsEditing(false)}
          />
        </div>
      )}

      {report && !isEditing && (
        <article
          className={`${header ? 'mt-4' : ''} flex flex-col gap-4 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,24rem)] lg:items-start lg:gap-6`}
        >
          <div className="flex min-w-0 flex-col gap-4">
            <ReportMiniMap report={report} />

            {report.communeName && (
              <p className="flex items-center gap-1.5 text-sm text-neutral-700">
                <MapPin aria-hidden="true" className="h-4 w-4 shrink-0 text-neutral-500" />
                <span>
                  <span className="sr-only">{fr.detail.communeLabel} </span>
                  {report.communeName}
                </span>
              </p>
            )}

            <ReportPhotoGallery reportId={report.id} />

            <div role="group" aria-label={fr.detail.badgesLabel} className="flex flex-wrap gap-1.5">
              <Badge label={reportCategoryLabel(report)} tone="gray" />
              <Badge
                label={fr.importanceBadge[report.importance]}
                tone={importanceTone(report.importance)}
              />
              <Badge label={fr.status[report.status]} tone={statusTone(report.status)} />
            </div>

            <h1 className="text-xl font-semibold text-neutral-900">{report.title}</h1>

            {report.description && (
              <p className="text-sm whitespace-pre-wrap text-neutral-700">{report.description}</p>
            )}

            {report.proposedSolution && (
              <div>
                <h2 className="text-sm font-medium text-neutral-700">
                  {fr.detail.proposedSolutionLabel}
                </h2>
                <p className="text-sm whitespace-pre-wrap text-neutral-700">
                  {report.proposedSolution}
                </p>
              </div>
            )}

            {report.status === 'duplicate' && report.duplicateOfNumber !== null && (
              <p className="text-sm text-neutral-500">
                {fr.detail.duplicateOfNotice(formatReportRef(report.duplicateOfNumber))}{' '}
                <Link
                  to={reportPath(report.duplicateOfNumber)}
                  {...(inOverlay ? { state: REPORT_OVERLAY_STATE, replace: true } : {})}
                  className="font-medium text-teal-700 hover:underline"
                >
                  {fr.map.viewDetail}
                </Link>
              </p>
            )}

            <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
              <div>
                <dt className="text-neutral-500">{fr.detail.reportedBy}</dt>
                <dd className="font-medium text-neutral-900">
                  {displayActor(
                    report.authorRole,
                    report.authorDisplayName,
                    report.authorOrganization,
                  )}
                </dd>
              </div>
              <div>
                <dt className="text-neutral-500">{fr.detail.confirmations}</dt>
                <dd className="font-medium text-neutral-900">{report.confirmationsCount}</dd>
              </div>
              <div>
                <dt className="text-neutral-500">{fr.detail.ref.label}</dt>
                <dd>
                  <ReportRefCopy number={report.number} />
                </dd>
              </div>
            </dl>

            {canSeeAuthorContact && (
              <div className="text-sm">
                {authorContactMutation.data ? (
                  <p className="font-medium text-neutral-900">{authorContactMutation.data}</p>
                ) : (
                  <button
                    type="button"
                    onClick={() => authorContactMutation.mutate(report.id)}
                    disabled={authorContactMutation.isPending}
                    className="font-medium text-teal-700 hover:underline disabled:opacity-60"
                  >
                    {authorContactMutation.isPending
                      ? fr.detail.authorContact.loading
                      : fr.detail.authorContact.reveal}
                  </button>
                )}
                {authorContactMutation.isError && (
                  <p role="alert" className="mt-1 text-xs text-red-700">
                    {fr.detail.authorContact.error}
                  </p>
                )}
                {authorContactMutation.data && (
                  <p className="mt-1 text-xs text-neutral-500">{fr.detail.authorContact.notice}</p>
                )}
              </div>
            )}

            <div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={!user || isAuthor || confirmMutation.isPending}
                  aria-busy={confirmMutation.isPending}
                  onClick={() => confirmMutation.mutate()}
                  className="inline-flex items-center justify-center gap-1 rounded-md bg-teal-700 px-3 py-2 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-60"
                >
                  {hasConfirmed ? (
                    <>
                      <Check className="size-4" />
                      {fr.detail.confirmed}
                    </>
                  ) : (
                    fr.detail.confirm
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => void share()}
                  className="inline-flex items-center justify-center rounded-md border border-neutral-300 px-3 py-2 text-sm font-medium text-neutral-700 hover:bg-neutral-50"
                >
                  {fr.detail.share}
                </button>
              </div>
              {confirmMutation.isError && <ErrorMessage message={fr.detail.confirmError} />}
              {shareFeedback === 'copied' && (
                <p role="status" className="mt-1 text-xs text-neutral-500">
                  {fr.detail.linkCopied}
                </p>
              )}
              {shareFeedback === 'error' && (
                <p role="alert" className="mt-1 text-xs text-red-700">
                  {fr.detail.shareError}
                </p>
              )}
            </div>

            <p className="text-xs text-neutral-500">
              {(report.status === 'resolved' || report.status === 'validated') && report.resolvedAt
                ? fr.detail.resolvedOn(formatDate(report.resolvedAt))
                : fr.detail.updatedOn(formatDate(report.updatedAt))}
            </p>

            {editFeedback === 'saved' && (
              <p role="status" className="text-sm text-teal-800">
                {fr.detail.edit.saved}
              </p>
            )}

            {(nextStatuses.length > 0 || canEdit || canDelete) && (
              <div className="flex flex-col gap-2 rounded-md border border-neutral-200 p-3">
                {isChangingStatus ? (
                  <ChangeStatusForm
                    options={nextStatuses}
                    isSubmitting={changeStatusMutation.isPending}
                    submitErrorMessage={
                      changeStatusMutation.isError ? fr.detail.lifecycle.submitError : null
                    }
                    onSubmit={handleChangeStatus}
                    onCancel={() => setIsChangingStatus(false)}
                  />
                ) : (
                  <div className="flex flex-wrap gap-3">
                    {nextStatuses.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setIsChangingStatus(true)}
                        className="text-sm font-medium text-teal-700 hover:underline"
                      >
                        {fr.detail.lifecycle.changeStatusTitle}
                      </button>
                    )}
                    {canEdit && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditFeedback(null)
                          updateMutation.reset()
                          setIsEditing(true)
                        }}
                        className="text-sm font-medium text-teal-700 hover:underline"
                      >
                        {fr.detail.editReport}
                      </button>
                    )}
                    {canDelete && (
                      <button
                        type="button"
                        onClick={handleDelete}
                        disabled={deleteMutation.isPending}
                        className="text-sm font-medium text-red-700 hover:underline disabled:opacity-60"
                      >
                        {deleteMutation.isPending ? fr.detail.deleting : fr.detail.deleteReport}
                      </button>
                    )}
                  </div>
                )}
                {deleteMutation.isError && (
                  <p role="alert" className="text-sm text-red-700">
                    {fr.detail.deleteReportError}
                  </p>
                )}
              </div>
            )}

            <StatusHistory report={report} />
          </div>

          {/* A light rule sets the comments apart from the report; stretched so it
              runs the full height of the taller column. */}
          <div className="lg:self-stretch lg:border-l lg:border-neutral-200 lg:pl-6">
            <CommentList reportId={report.id} />
          </div>
        </article>
      )}
    </div>
  )
}
