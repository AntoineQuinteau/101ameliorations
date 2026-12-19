import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { reportPath } from '../../lib/reportRef'

/** The bordered, fully tappable card that links to a report's detail page —
 * the row of both card lists on `/admin` (`TriageQueue`, `AdminReportCardList`),
 * which lay out its content differently through `className`. */
export function AdminReportCardLink({
  reportNumber,
  className,
  children,
}: {
  reportNumber: number
  className: string
  children: ReactNode
}) {
  return (
    <Link
      to={reportPath(reportNumber)}
      className={`flex rounded-md border border-neutral-200 p-3 hover:bg-neutral-50 ${className}`}
    >
      {children}
    </Link>
  )
}
