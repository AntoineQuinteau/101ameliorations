import { Lightbulb } from 'lucide-react'
import { fr } from '../../i18n/fr'

/** The "solution proposée" marker of the admin listing (spec §6.6): a
 * lightbulb whose label shows as a tooltip on hover (`title`) and is read by
 * screen readers (`role="img"` + `aria-label`). The cards shown on touch
 * screens, which have no hover, pass `withLabel` to print it next to the
 * icon instead. */
export function ProposedSolutionIcon({ withLabel = false }: { withLabel?: boolean }) {
  const label = fr.admin.table.hasProposedSolution
  if (withLabel)
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-medium text-amber-800">
        <Lightbulb aria-hidden="true" size={14} />
        {label}
      </span>
    )
  return (
    <span
      role="img"
      aria-label={label}
      title={label}
      className="inline-flex shrink-0 cursor-help items-center justify-center rounded-full bg-amber-100 p-1 text-amber-800"
    >
      <Lightbulb aria-hidden="true" size={14} />
    </span>
  )
}
