import { ArrowDown } from 'lucide-react'
import { Fragment } from 'react'
import { BackLink } from '../../components/BackLink'
import { Badge } from '../../components/Badge'
import { fr } from '../../i18n/fr'
import { statusTone } from '../../lib/reportPresentation'
import type { ReportStatus } from '../../types/report'
import { StatusDescriptionList } from './StatusDescriptionList'

/** The usual path of a report, from creation to resolution (spec §3). */
const USUAL_PATH: ReportStatus[] = ['new', 'transmitted', 'acknowledged', 'in_progress', 'resolved']

/** Public guide to report statuses (`/statuts`, spec §6.1), opened from the
 * map's "À propos" sheet: what each status means and how a report moves from
 * one to the next. Static content, no auth guard. */
export function StatusGuidePage() {
  const guide = fr.statusGuide

  return (
    <div className="mx-auto max-w-2xl px-4 py-4">
      <BackLink />

      <h1 className="mt-4 text-xl font-semibold text-neutral-900">{guide.title}</h1>
      <p className="mt-2 text-sm text-neutral-600">{guide.intro}</p>

      <section className="mt-6 flex flex-col gap-3 text-sm text-neutral-700">
        <h2 className="text-base font-semibold text-neutral-900">{guide.pathTitle}</h2>
        <ol className="flex flex-col items-start gap-1">
          {USUAL_PATH.map((status, index) => (
            <Fragment key={status}>
              {index > 0 && (
                <li aria-hidden="true" className="pl-4 text-neutral-400">
                  <ArrowDown size={16} />
                </li>
              )}
              <li>
                <Badge label={fr.status[status]} tone={statusTone(status)} />
              </li>
            </Fragment>
          ))}
        </ol>
        {guide.pathParagraphs.map((paragraph) => (
          <p key={paragraph}>{paragraph}</p>
        ))}
      </section>

      <section className="mt-6 flex flex-col gap-3 text-sm text-neutral-700">
        <h2 className="text-base font-semibold text-neutral-900">{guide.statusesTitle}</h2>
        <StatusDescriptionList descriptions={guide.descriptions} />
      </section>

      <p className="mt-6 rounded-md bg-teal-50 p-3 text-sm text-teal-900">{guide.confirmTip}</p>
    </div>
  )
}
