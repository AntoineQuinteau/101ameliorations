import { useState } from 'react'
import { Modal } from '../../components/Modal'
import { fr } from '../../i18n/fr'
import { formatReportRef } from '../../lib/reportRef'
import type { UserRole } from '../../types/profile'
import type { Report, ReportStatus } from '../../types/report'
import { statusNoteSchema } from '../report/statusChangeSchemas'
import { batchTargetStatuses, splitByTransition } from './batchSelection'
import { useBatchStatusChange } from './useBatchActions'

// Reports listed by name among those the chosen status leaves out; the rest
// are counted, so a large selection doesn't turn the dialog into a scroll.
const MAX_LISTED_EXCLUDED = 10

/** "Changer le statut" for the admin selection (spec §6.6). The menu offers
 * the statuses the role may move at least one selected report to; once one
 * is chosen, the dialog says how many reports will change and lists apart
 * those that may not, which leave the selection when the change is sent.
 * One request for all the others (`change_reports_status`), all or nothing.
 *
 * A refused request has usually met a report changed in the meantime:
 * `onRefresh` reloads the selection's statuses, and the dialog stays open on
 * them so the moderator can check and send again. */
export function BatchStatusDialog({
  role,
  reports,
  onRemove,
  onRefresh,
  onDone,
  onClose,
}: {
  role: UserRole
  reports: readonly Report[]
  onRemove: (ids: readonly string[]) => void
  onRefresh: () => Promise<void>
  onDone: (count: number, toStatus: ReportStatus) => void
  onClose: () => void
}) {
  const targets = batchTargetStatuses(role, reports)
  const [toStatus, setToStatus] = useState<ReportStatus | ''>('')
  const [note, setNote] = useState('')
  const [validationError, setValidationError] = useState<string | null>(null)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const mutation = useBatchStatusChange()

  // A refresh can take away the chosen status (no selected report may reach it
  // any more): the menu then falls back to its placeholder.
  const chosen = toStatus !== '' && targets.includes(toStatus) ? toStatus : null
  const split = chosen ? splitByTransition(role, reports, chosen) : null
  const statusLabel = chosen ? fr.status[chosen] : ''

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    if (!chosen || !split || split.eligible.length === 0 || mutation.isPending) return

    const parsedNote = statusNoteSchema.safeParse(note)
    if (!parsedNote.success) {
      setValidationError(fr.admin.batchStatus.invalidNote)
      return
    }
    setValidationError(null)
    setSubmitError(null)

    if (split.excluded.length > 0) onRemove(split.excluded.map((report) => report.id))
    const target = chosen
    mutation.mutate(
      {
        ids: split.eligible.map((report) => report.id),
        toStatus: target,
        note: parsedNote.data.length > 0 ? parsedNote.data : null,
      },
      {
        onSuccess: (count) => onDone(count, target),
        onError: () => {
          setSubmitError(fr.admin.batchStatus.error)
          void onRefresh()
        },
      },
    )
  }

  const listedExcluded = split?.excluded.slice(0, MAX_LISTED_EXCLUDED) ?? []
  const unlistedExcludedCount = (split?.excluded.length ?? 0) - listedExcluded.length

  return (
    <Modal title={fr.admin.batchStatus.title} onClose={onClose} contentClassName="p-4">
      <form onSubmit={handleSubmit} className="flex flex-col gap-3">
        <label className="flex flex-col gap-1 text-sm text-neutral-700">
          {fr.admin.batchStatus.newStatusLabel}
          <select
            value={chosen ?? ''}
            onChange={(event) => {
              setToStatus(event.target.value as ReportStatus | '')
              setSubmitError(null)
            }}
            className="rounded-md border border-neutral-300 px-3 py-2 text-sm focus:border-teal-700 focus:ring-1 focus:ring-teal-700 focus:outline-none"
          >
            <option value="" disabled>
              {fr.admin.batchStatus.chooseStatus}
            </option>
            {targets.map((status) => (
              <option key={status} value={status}>
                {fr.status[status]}
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1 text-sm text-neutral-700">
          {fr.admin.batchStatus.noteLabel}
          <textarea
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder={fr.admin.batchStatus.notePlaceholder}
            rows={2}
            maxLength={500}
            className="rounded-md border border-neutral-300 px-3 py-2 text-sm focus:border-teal-700 focus:ring-1 focus:ring-teal-700 focus:outline-none"
          />
        </label>

        {split && (
          <div aria-live="polite" className="flex flex-col gap-2 text-sm">
            {split.eligible.length > 0 ? (
              <p className="font-medium text-neutral-900">
                {fr.admin.batchStatus.willChange(split.eligible.length, statusLabel)}
              </p>
            ) : (
              <p className="font-medium text-neutral-900">{fr.admin.batchStatus.nothingEligible}</p>
            )}
            {split.excluded.length > 0 && (
              <div className="rounded-md bg-amber-50 p-3 text-amber-900">
                <p>{fr.admin.batchStatus.excludedTitle(split.excluded.length, statusLabel)}</p>
                <ul className="mt-1 list-disc pl-5">
                  {listedExcluded.map((report) => (
                    <li key={report.id} className="break-words">
                      {fr.admin.batchStatus.excludedItem(
                        formatReportRef(report.number),
                        report.title,
                        fr.status[report.status],
                      )}
                    </li>
                  ))}
                </ul>
                {unlistedExcludedCount > 0 && (
                  <p className="mt-1">{fr.admin.batchStatus.excludedMore(unlistedExcludedCount)}</p>
                )}
              </div>
            )}
          </div>
        )}

        {(validationError ?? submitError) && (
          <p role="alert" className="text-sm text-red-700">
            {validationError ?? submitError}
          </p>
        )}

        <div className="flex flex-wrap gap-2">
          <button
            type="submit"
            disabled={!split || split.eligible.length === 0 || mutation.isPending}
            aria-busy={mutation.isPending}
            className="inline-flex items-center justify-center rounded-md bg-teal-700 px-3 py-2 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-60"
          >
            {mutation.isPending
              ? fr.admin.batchStatus.submitting
              : split && split.eligible.length > 0
                ? fr.admin.batchStatus.confirm(split.eligible.length)
                : fr.admin.selection.changeStatus}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-neutral-300 px-3 py-2 text-sm font-medium text-neutral-700 hover:bg-neutral-50"
          >
            {fr.admin.batchStatus.cancel}
          </button>
        </div>
      </form>
    </Modal>
  )
}
