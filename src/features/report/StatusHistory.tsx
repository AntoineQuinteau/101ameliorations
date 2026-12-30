import { useId, type ReactNode } from 'react'
import { Badge } from '../../components/Badge'
import { ErrorMessage } from '../../components/ErrorMessage'
import { Spinner } from '../../components/Spinner'
import { fr } from '../../i18n/fr'
import { displayActor, statusTone } from '../../lib/reportPresentation'
import type { Report } from '../../types/report'
import type { StatusChange } from '../../types/statusChange'
import type { ReportReminder } from '../../api/transmissions'
import { formatDate } from '../../utils/formatDate'
import { useReportReminders, useStatusHistory } from './useStatusHistory'

/** "Historique des statuts" section of the report detail (spec §6.3), as a vertical
 * timeline rather than cards, so it cannot be mistaken for the comments
 * below/beside it: one step per status the report entered — its creation
 * first, then every change — each with who did it, when, and their note if
 * they left one. The status a change came *from* is the previous step's.
 * Self-contained, like CommentList: owns its own query and renders its own
 * loading/error states. The creation step comes from the report itself, so
 * it shows straight away and the section is never empty.
 *
 * Reminders (spec §6.3, §6.6) are steps too, "Relancé", placed by date among
 * the changes: a reminder is no status change, and its recipient is never
 * shown (it isn't public). */
export function StatusHistory({ report }: { report: Report }) {
  const titleId = useId()
  const { data: history, isLoading, isError, refetch } = useStatusHistory(report.id)
  // A failed reminders request only hides the reminders: the status history,
  // the section's substance, still shows.
  const { data: reminders } = useReportReminders(report.id)
  const steps: Array<
    { kind: 'change'; change: StatusChange } | { kind: 'reminder'; reminder: ReportReminder }
  > = [
    ...(history ?? []).map((change) => ({ kind: 'change' as const, change })),
    ...(history ? (reminders ?? []) : []).map((reminder) => ({
      kind: 'reminder' as const,
      reminder,
    })),
  ].sort((a, b) => Date.parse(stepDate(a)) - Date.parse(stepDate(b)))

  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-3">
      <h2 id={titleId} className="text-sm font-semibold text-neutral-900">
        {fr.detail.lifecycle.historyTitle}
      </h2>

      <ol className="flex flex-col">
        <TimelineStep
          label={fr.status.new}
          tone={statusTone('new')}
          date={report.createdAt}
          actor={displayActor(
            report.authorRole,
            report.authorDisplayName,
            report.authorOrganization,
          )}
        >
          <p className="text-sm text-neutral-700">{fr.detail.lifecycle.createdStep}</p>
        </TimelineStep>

        {steps.map((step) =>
          step.kind === 'change' ? (
            <TimelineStep
              key={step.change.id}
              label={fr.status[step.change.toStatus]}
              tone={statusTone(step.change.toStatus)}
              date={step.change.createdAt}
              actor={displayActor(
                step.change.changedByRole,
                step.change.changedByDisplayName,
                step.change.changedByOrganization,
              )}
            >
              {step.change.note && (
                <p className="text-sm whitespace-pre-wrap text-neutral-700">{step.change.note}</p>
              )}
            </TimelineStep>
          ) : (
            <TimelineStep
              key={step.reminder.id}
              label={fr.detail.lifecycle.remindedStep}
              tone={statusTone('transmitted')}
              date={step.reminder.remindedAt}
            >
              <p className="text-sm text-neutral-700">{fr.detail.lifecycle.remindedNote}</p>
            </TimelineStep>
          ),
        )}
      </ol>

      {isLoading && <Spinner />}
      {isError && (
        <ErrorMessage message={fr.detail.lifecycle.historyLoadError} onRetry={() => refetch()} />
      )}
    </section>
  )
}

function stepDate(
  step: { kind: 'change'; change: StatusChange } | { kind: 'reminder'; reminder: ReportReminder },
): string {
  return step.kind === 'change' ? step.change.createdAt : step.reminder.remindedAt
}

function TimelineStep({
  label,
  tone,
  date,
  actor,
  children,
}: {
  label: string
  tone: ReturnType<typeof statusTone>
  date: string
  actor?: string
  children?: ReactNode
}) {
  return (
    <li className="group relative flex flex-col gap-1 pb-5 pl-6 last:pb-0">
      {/* The line runs from this step's dot down to the next step's. */}
      <span
        aria-hidden="true"
        className="absolute top-3 -bottom-2 left-[4px] w-0.5 bg-neutral-400 group-last:hidden"
      />
      <span
        aria-hidden="true"
        className="absolute top-1.5 left-0 size-2.5 rounded-full border-2 border-teal-700 bg-white"
      />
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <Badge label={label} tone={tone} />
        <span className="text-xs text-neutral-500">{formatDate(date)}</span>
      </div>
      {actor && <p className="text-xs text-neutral-500">{actor}</p>}
      {children}
    </li>
  )
}
