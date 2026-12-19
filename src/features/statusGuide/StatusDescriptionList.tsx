import { Badge } from '../../components/Badge'
import { fr } from '../../i18n/fr'
import { statusTone } from '../../lib/reportPresentation'
import { reportStatusSchema, type ReportStatus } from '../../types/report'

/** Every report status, in lifecycle order, as its badge next to a one-line
 * explanation. Shared by the public status guide (`/statuts`) and `/admin`'s
 * help tab, which pass their own wording: the public one speaks to the people
 * who report, the admin one to the staff who sort and process. */
export function StatusDescriptionList({
  descriptions,
}: {
  descriptions: Record<ReportStatus, string>
}) {
  return (
    <dl className="flex flex-col gap-3">
      {reportStatusSchema.options.map((status) => (
        <div key={status} className="flex flex-col gap-1 md:flex-row md:gap-3">
          <dt className="shrink-0 md:w-48">
            <Badge label={fr.status[status]} tone={statusTone(status)} />
          </dt>
          <dd>{descriptions[status]}</dd>
        </div>
      ))}
    </dl>
  )
}
