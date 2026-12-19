import { Navigate, useLocation, useMatch } from 'react-router-dom'
import { NotFoundPage } from '../../components/NotFoundPage'
import { parseReportPathSegment, reportPath } from '../../lib/reportRef'
import { LegacyReportRedirect } from '../report/LegacyReportRedirect'
import { ReportDetailModal } from '../report/ReportDetailModal'
import { ReportDetailPage } from '../report/ReportDetailPage'
import { isReportOverlayState } from '../report/reportOverlay'
import { MapPage } from './MapPage'

/** Element of the `/`, `/:reportRef` (the `/s45783` detail URL, spec §6.3) and legacy
 * `/k/:id` routes. `/s<number>` is the full detail page, except when the desktop marker
 * click flagged the navigation (see `REPORT_OVERLAY_STATE`): then the map stays mounted
 * and the detail opens in a modal over it. `MapPage` sits at the same position in the `/`
 * and the modal renders, which is what keeps it (and Leaflet) mounted across the
 * navigation. `useMatch` rather than `useParams`: a layout route doesn't see its child's
 * params.
 *
 * `/:reportRef` matches every single-segment path no other route claims, so a segment
 * that isn't a report reference gets the 404 page, and a non-canonical spelling
 * (`/S45783`, `/s045783`) is redirected to `/s45783`. */
export function MapRoute() {
  const refSegment = useMatch('/:reportRef')?.params.reportRef
  const legacyReportId = useMatch('/k/:id')?.params.id
  const { search, hash, state } = useLocation()

  if (legacyReportId !== undefined) return <LegacyReportRedirect reportId={legacyReportId} />

  const parsedRef = refSegment === undefined ? null : parseReportPathSegment(refSegment)
  if (refSegment !== undefined && !parsedRef) return <NotFoundPage />
  if (parsedRef && !parsedRef.canonical) {
    return <Navigate to={`${reportPath(parsedRef.number)}${search}${hash}`} replace state={state} />
  }

  const reportNumber = parsedRef?.number
  const isOverlay = reportNumber !== undefined && isReportOverlayState(state)

  if (reportNumber !== undefined && !isOverlay) {
    return <ReportDetailPage reportNumber={reportNumber} />
  }
  return (
    <>
      <MapPage isReportOverlayOpen={isOverlay} />
      {isOverlay && <ReportDetailModal key={reportNumber} reportNumber={reportNumber} />}
    </>
  )
}
