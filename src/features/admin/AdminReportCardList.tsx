import { Badge } from '../../components/Badge'
import { fr } from '../../i18n/fr'
import { statusTone } from '../../lib/reportPresentation'
import { formatReportRef } from '../../lib/reportRef'
import { reportCategoryLabel, type Report } from '../../types/report'
import { formatDate } from '../../utils/formatDate'
import { AdminReportCardLink } from './AdminReportCardLink'

/** The admin report listing below the `md` breakpoint, where the seven-column
 * table would need a horizontal scroll: one tappable card per report, like
 * `TriageQueue` and `MyReportList`. Same data as the table; `AdminReportTable`
 * renders both and CSS picks one. */
export function AdminReportCardList({ reports }: { reports: Report[] }) {
  return (
    <ul aria-label={fr.admin.tabs.reports} className="flex flex-col gap-2 md:hidden">
      {reports.map((report) => (
        <li key={report.id}>
          <AdminReportCardLink reportNumber={report.number} className="flex-col gap-2">
            <span className="text-sm font-medium break-words text-neutral-900">{report.title}</span>
            <span className="flex flex-wrap items-center gap-2">
              <Badge label={fr.status[report.status]} tone={statusTone(report.status)} />
              {report.proposedSolution && (
                <Badge label={fr.admin.table.hasProposedSolution} tone="indigo" />
              )}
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
