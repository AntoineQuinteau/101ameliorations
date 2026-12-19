import { Link } from 'react-router-dom'
import { Badge } from '../../components/Badge'
import { BottomSheet } from '../../components/BottomSheet'
import { fr } from '../../i18n/fr'
import { reportPath } from '../../lib/reportRef'
import { statusTone, importanceTone } from '../../lib/reportPresentation'
import { reportCategoryLabel, type Report } from '../../types/report'
import { X } from 'lucide-react'

/** Bottom sheet shown for a report: summary, and (unless `interactive` is false) a close
 * button and a link to the full detail page. Deliberately not a Leaflet popup — mixing
 * Leaflet's own DOM with react-router links inside it is fragile, and a bottom sheet is
 * the better mobile ergonomic anyway.
 *
 * `interactive={false}` is for the desktop hover preview: it closes on its own once the
 * pointer leaves the marker (see `ClusteredReportMarkers`'s `onHover`), and a click on the
 * marker itself already opens the detail modal — so neither a close
 * button nor a "voir le détail" link serves a purpose there. Mobile's tap-to-open card
 * keeps both (`interactive` defaults to true).
 *
 * The hover preview also lets the pointer through to the map. It opens at the bottom of
 * the screen, so for a marker down there it opens right under the pointer: if it took
 * the pointer, the marker would lose its hover, the preview would close, the marker
 * would be hovered again, and the two would flicker for as long as the pointer stayed. */
export function ReportPreviewCard({
  report,
  onClose,
  interactive = true,
  clearOfFiltersCard = false,
}: {
  report: Report
  onClose: () => void
  interactive?: boolean
  /** See `BottomSheet`. */
  clearOfFiltersCard?: boolean
}) {
  return (
    <BottomSheet clearOfFiltersCard={clearOfFiltersCard} passThrough={!interactive}>
      <div className="flex flex-col gap-2">
        <div className="flex items-start justify-between gap-2">
          <h2 className="text-sm font-semibold text-neutral-900">{report.title}</h2>
          {interactive && (
            <button
              type="button"
              onClick={onClose}
              aria-label={fr.common.close}
              className="shrink-0 text-neutral-400 hover:text-neutral-600"
            >
              <X className="size-5" />
            </button>
          )}
        </div>
        <div className="flex flex-wrap gap-1.5">
          <Badge label={reportCategoryLabel(report)} tone="gray" />
          <Badge
            label={fr.importanceBadge[report.importance]}
            tone={importanceTone(report.importance)}
          />
          <Badge label={fr.status[report.status]} tone={statusTone(report.status)} />
        </div>
        <p className="text-xs text-neutral-500">
          {fr.map.confirmationsCount(report.confirmationsCount)}
        </p>
        {interactive && (
          <Link
            to={reportPath(report.number)}
            className="mt-1 inline-flex items-center justify-center rounded-md bg-teal-700 px-3 py-2 text-sm font-medium text-white hover:bg-teal-800"
          >
            {fr.map.viewDetail}
          </Link>
        )}
      </div>
    </BottomSheet>
  )
}
