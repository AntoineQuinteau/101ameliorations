import { Badge } from '../../components/Badge'
import { fr } from '../../i18n/fr'
import { statusTone } from '../../lib/reportPresentation'
import { formatReportRef } from '../../lib/reportRef'
import { reportCategoryLabel, type Report } from '../../types/report'
import { formatDate } from '../../utils/formatDate'
import { AdminReportCardLink } from './AdminReportCardLink'
import { ProposedSolutionIcon } from './ProposedSolutionIcon'
import { SelectionCheckbox } from './SelectionCheckbox'

/** The admin report listing below the `md` breakpoint, where the seven-column
 * table would need a horizontal scroll: one tappable card per report, like
 * `TriageQueue` and `MyReportList`. Same data as the table; `AdminReportTable`
 * renders both and CSS picks one. Each card has its selection checkbox
 * beside it (spec §6.6), outside the link, so ticking it never opens the
 * report. */
export function AdminReportCardList({
  reports,
  selectedIds,
  onToggle,
}: {
  reports: Report[]
  selectedIds: ReadonlySet<string>
  onToggle: (report: Report) => void
}) {
  return (
    <ul aria-label={fr.admin.tabs.reports} className="flex flex-col gap-2 md:hidden">
      {reports.map((report) => (
        <li key={report.id} className="flex items-center gap-1">
          <label className="flex shrink-0 cursor-pointer items-center self-stretch pr-2">
            <SelectionCheckbox
              checked={selectedIds.has(report.id)}
              label={fr.admin.selection.selectReport(formatReportRef(report.number))}
              onChange={() => onToggle(report)}
            />
          </label>
          <AdminReportCardLink
            reportNumber={report.number}
            className="min-w-0 flex-1 flex-col gap-2"
          >
            <span className="text-sm font-medium break-words text-neutral-900">{report.title}</span>
            <span className="flex flex-wrap items-center gap-2">
              <Badge label={fr.status[report.status]} tone={statusTone(report.status)} />
              {report.proposedSolution && <ProposedSolutionIcon withLabel />}
            </span>
            <span className="text-xs text-neutral-500">
              {formatReportRef(report.number)} · {reportCategoryLabel(report)} ·{' '}
              {formatDate(report.createdAt)}
            </span>
            <span className="text-xs text-neutral-500">
              {fr.map.confirmationsCount(report.confirmationsCount)} ·{' '}
              {fr.admin.table.commentsCount(report.commentsCount)}
            </span>
          </AdminReportCardLink>
        </li>
      ))}
    </ul>
  )
}
