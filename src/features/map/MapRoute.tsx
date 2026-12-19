import { useLocation, useMatch } from 'react-router-dom'
import { ReportDetailModal } from '../report/ReportDetailModal'
import { ReportDetailPage } from '../report/ReportDetailPage'
import { isReportOverlayState } from '../report/reportOverlay'
import { MapPage } from './MapPage'

/** Element of the `/` and `/k/:id` routes. `/k/:id` is the full detail page, except when
 * the desktop marker click flagged the navigation (see `REPORT_OVERLAY_STATE`): then the
 * map stays mounted and the detail opens in a modal over it. `MapPage` sits at the same
 * position in the `/` and the modal renders, which is what keeps it (and Leaflet)
 * mounted across the navigation. `useMatch` rather than `useParams`: a layout route
 * doesn't see its child's params. */
export function MapRoute() {
  const reportId = useMatch('/k/:id')?.params.id
  const { state } = useLocation()
  const isOverlay = reportId !== undefined && isReportOverlayState(state)

  if (reportId !== undefined && !isOverlay) return <ReportDetailPage reportId={reportId} />
  return (
    <>
      <MapPage isReportOverlayOpen={isOverlay} />
      {isOverlay && <ReportDetailModal key={reportId} reportId={reportId} />}
    </>
  )
}
