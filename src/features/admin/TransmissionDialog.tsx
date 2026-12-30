import { useId, useState } from 'react'
import { z } from 'zod'
import { ErrorMessage } from '../../components/ErrorMessage'
import { Modal } from '../../components/Modal'
import { Spinner } from '../../components/Spinner'
import { fr } from '../../i18n/fr'
import { formatReportRef } from '../../lib/reportRef'
import type { Report } from '../../types/report'
import { formatDate } from '../../utils/formatDate'
import { statusNoteSchema } from '../report/statusChangeSchemas'
import { sharedCommune } from './transmission'
import { downloadTransmissionCsv } from './useBatchActions'
import {
  useTransmissionPlan,
  useTransmissionRecipients,
  useTransmitReports,
  type TransmissionSource,
} from './useTransmission'

// Mirrors transmission_batches.recipient's CHECK (2 to 200 characters,
// trimmed by transmit_reports()).
const recipientSchema = z.string().trim().min(2).max(200)

// Reports left out that are listed by name; the rest are counted.
const MAX_LISTED_EXCLUDED = 10

const INPUT_CLASS =
  'rounded-md border border-neutral-300 px-3 py-2 text-sm focus:border-teal-700 focus:ring-1 focus:ring-teal-700 focus:outline-none'

/** The list a download froze: confirming sends exactly these reports (spec
 * §6.6), whatever arrived or changed since. */
interface FrozenList {
  toTransmit: Report[]
  reminders: Report[]
}

/** "Transmettre à une collectivité" (spec §6.6), in three steps:
 *  1. scope and recipient — a commune's new reports, with or without the
 *     reminders due, or a manual selection minus what can be neither
 *     transmitted nor reminded;
 *  2. download the CSV, which freezes the list;
 *  3. confirm the email was sent → `transmit_reports()`, all or nothing.
 * Sending the email stays with the moderator (spec §11 decision 7). */
export function TransmissionDialog({
  source,
  onDone,
  onClose,
}: {
  source: TransmissionSource
  onDone: (message: string) => void
  onClose: () => void
}) {
  const t = fr.admin.transmission
  const scopeName = useId()
  const recipientsListId = useId()
  const [withReminders, setWithReminders] = useState(false)
  const [recipient, setRecipient] = useState('')
  const [note, setNote] = useState('')
  const [frozen, setFrozen] = useState<FrozenList | null>(null)
  const [isDownloading, setIsDownloading] = useState(false)
  const [downloadError, setDownloadError] = useState(false)
  const [unresolvedAddressCount, setUnresolvedAddressCount] = useState(0)
  const [validationError, setValidationError] = useState<string | null>(null)
  const [submitError, setSubmitError] = useState(false)

  // A selection keeps every report it can: reminders are always considered.
  const planQuery = useTransmissionPlan(source, source.kind === 'selection' || withReminders)
  const plan = planQuery.data?.plan
  const commune =
    source.kind === 'commune'
      ? { inseeCode: source.inseeCode, name: source.name }
      : sharedCommune(source.reports)
  const recipients = useTransmissionRecipients(commune?.inseeCode ?? null)
  const transmit = useTransmitReports()

  const list: FrozenList | null = frozen ?? (plan ? plan : null)
  const total = list ? list.toTransmit.length + list.reminders.length : 0

  function validate(): { recipient: string; note: string | null } | null {
    const parsedRecipient = recipientSchema.safeParse(recipient)
    if (!parsedRecipient.success) {
      setValidationError(t.recipientInvalid)
      return null
    }
    const parsedNote = statusNoteSchema.safeParse(note)
    if (!parsedNote.success) {
      setValidationError(t.invalidNote)
      return null
    }
    setValidationError(null)
    return {
      recipient: parsedRecipient.data,
      note: parsedNote.data.length > 0 ? parsedNote.data : null,
    }
  }

  async function handleDownload() {
    const current = frozen ?? plan
    if (!current || total === 0 || isDownloading) return
    if (!validate()) return
    setIsDownloading(true)
    setDownloadError(false)
    setSubmitError(false)
    try {
      const { unresolvedAddressCount: unresolved } = await downloadTransmissionCsv([
        ...current.toTransmit,
        ...current.reminders,
      ])
      setUnresolvedAddressCount(unresolved)
      setFrozen({ toTransmit: current.toTransmit, reminders: current.reminders })
    } catch {
      setDownloadError(true)
    } finally {
      setIsDownloading(false)
    }
  }

  function handleConfirm() {
    if (!frozen || transmit.isPending) return
    const values = validate()
    if (!values) return
    setSubmitError(false)
    transmit.mutate(
      {
        ids: [...frozen.toTransmit, ...frozen.reminders].map((report) => report.id),
        recipient: values.recipient,
        note: values.note,
      },
      {
        onSuccess: (result) =>
          onDone(t.success(result.transmittedCount, result.reminderCount, values.recipient)),
        onError: () => setSubmitError(true),
      },
    )
  }

  function handleRecompute() {
    setFrozen(null)
    setSubmitError(false)
    void planQuery.refetch()
  }

  const excluded = !frozen && plan ? plan.excluded : []
  const listedExcluded = excluded.slice(0, MAX_LISTED_EXCLUDED)
  const lastTransmittedAt = (report: Report) =>
    planQuery.data?.dates.get(report.id)?.lastTransmittedAt ?? null

  return (
    <Modal title={t.title} onClose={onClose} contentClassName="p-4">
      <div className="flex flex-col gap-4 text-sm">
        <p className="font-medium text-neutral-900">
          {commune ? t.commune(commune.name) : t.severalCommunes}
        </p>

        {source.kind === 'commune' && (
          <fieldset className="flex flex-col gap-1" disabled={frozen !== null}>
            <legend className="mb-1 text-neutral-700">{t.scopeLegend}</legend>
            <label className="flex items-center gap-2">
              <input
                type="radio"
                name={scopeName}
                checked={!withReminders}
                onChange={() => setWithReminders(false)}
                className="accent-teal-700"
              />
              {t.scopeNew}
            </label>
            <label className="flex items-center gap-2">
              <input
                type="radio"
                name={scopeName}
                checked={withReminders}
                onChange={() => setWithReminders(true)}
                className="accent-teal-700"
              />
              {t.scopeNewAndReminders}
            </label>
            <p className="text-xs text-neutral-500">{t.scopeNewAndRemindersHint}</p>
          </fieldset>
        )}

        <div aria-live="polite" className="flex flex-col gap-2">
          {planQuery.isFetching && !frozen && (
            <div className="flex items-center gap-2 text-neutral-500">
              <Spinner />
              {t.loading}
            </div>
          )}
          {planQuery.isError && !frozen && (
            <ErrorMessage message={t.loadError} onRetry={() => void planQuery.refetch()} />
          )}
          {list && !(planQuery.isFetching && !frozen) && (
            <p className="font-medium text-neutral-900">
              {total > 0
                ? t.counts(list.toTransmit.length, list.reminders.length)
                : t.nothingToTransmit}
            </p>
          )}
          {source.kind === 'selection' && excluded.length > 0 && (
            <div className="rounded-md bg-amber-50 p-3 text-amber-900">
              <p>{t.excludedTitle(excluded.length)}</p>
              <ul className="mt-1 list-disc pl-5">
                {listedExcluded.map(({ report, reason }) => {
                  const ref = formatReportRef(report.number)
                  const last = lastTransmittedAt(report)
                  return (
                    <li key={report.id} className="break-words">
                      {reason === 'tooRecent' && last
                        ? t.excludedTooRecent(ref, report.title, formatDate(last))
                        : t.excludedStatus(ref, report.title, fr.status[report.status])}
                    </li>
                  )
                })}
              </ul>
              {excluded.length > listedExcluded.length && (
                <p className="mt-1">{t.excludedMore(excluded.length - listedExcluded.length)}</p>
              )}
            </div>
          )}
        </div>

        <label className="flex flex-col gap-1 text-neutral-700">
          {t.recipientLabel}
          <input
            type="text"
            value={recipient}
            onChange={(event) => setRecipient(event.target.value)}
            placeholder={t.recipientPlaceholder}
            maxLength={200}
            list={recipientsListId}
            autoComplete="off"
            className={INPUT_CLASS}
          />
          <datalist id={recipientsListId}>
            {recipients.data?.map((value) => (
              <option key={value} value={value} />
            ))}
          </datalist>
        </label>

        <label className="flex flex-col gap-1 text-neutral-700">
          {t.noteLabel}
          <textarea
            value={note}
            onChange={(event) => setNote(event.target.value)}
            rows={2}
            maxLength={500}
            className={INPUT_CLASS}
          />
        </label>

        {validationError && (
          <p role="alert" className="text-red-700">
            {validationError}
          </p>
        )}

        <section className="flex flex-col gap-2 border-t border-neutral-200 pt-3">
          <h3 className="font-semibold text-neutral-900">{t.downloadStep}</h3>
          <button
            type="button"
            onClick={() => void handleDownload()}
            disabled={total === 0 || isDownloading}
            aria-busy={isDownloading}
            className="self-start rounded-md border border-teal-700 px-3 py-2 font-medium text-teal-800 hover:bg-teal-50 disabled:opacity-60"
          >
            {isDownloading ? t.downloading : frozen ? t.downloadAgain : t.download}
          </button>
          {frozen && <p className="text-neutral-500">{t.frozen}</p>}
          {frozen && unresolvedAddressCount > 0 && (
            <p role="status" className="text-amber-800">
              {fr.admin.transmissionCsv.missingAddresses(unresolvedAddressCount)}
            </p>
          )}
          {downloadError && (
            <p role="alert" className="text-red-700">
              {t.downloadError}
            </p>
          )}
        </section>

        <section className="flex flex-col gap-2 border-t border-neutral-200 pt-3">
          <h3 className="font-semibold text-neutral-900">{t.confirmStep}</h3>
          {frozen ? (
            <p className="text-neutral-900">
              {t.confirmQuestion(
                frozen.toTransmit.length,
                frozen.reminders.length,
                recipient.trim(),
              )}
            </p>
          ) : (
            <p className="text-neutral-500">{t.confirmDisabledHint}</p>
          )}
          {submitError && (
            <div role="alert" className="flex flex-col gap-2 text-red-700">
              <p>{t.error}</p>
              <button
                type="button"
                onClick={handleRecompute}
                className="self-start rounded-md border border-neutral-300 px-3 py-2 font-medium text-neutral-700 hover:bg-neutral-50"
              >
                {t.recompute}
              </button>
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleConfirm}
              disabled={!frozen || transmit.isPending}
              aria-busy={transmit.isPending}
              className="rounded-md bg-teal-700 px-3 py-2 font-medium text-white hover:bg-teal-800 disabled:opacity-60"
            >
              {transmit.isPending ? t.submitting : t.confirm}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-md border border-neutral-300 px-3 py-2 font-medium text-neutral-700 hover:bg-neutral-50"
            >
              {t.cancel}
            </button>
          </div>
        </section>
      </div>
    </Modal>
  )
}
