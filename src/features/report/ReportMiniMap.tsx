import { MapContainer, Marker } from 'react-leaflet'
import { MapTiles } from '../map/MapTiles'
import { getMarkerIcon } from '../map/markerIcons'
import type { Report } from '../../types/report'

/** Fixed, non-interactive mini map for the detail page: a single marker, no pan/zoom. */
export function ReportMiniMap({ report }: { report: Report }) {
  const position: [number, number] = [report.lat, report.lng]

  return (
    <div className="h-48 w-full overflow-hidden rounded-lg">
      <MapContainer
        center={position}
        zoom={15}
        className="h-full w-full"
        zoomControl={false}
        dragging={false}
        touchZoom={false}
        scrollWheelZoom={false}
        doubleClickZoom={false}
        boxZoom={false}
        keyboard={false}
      >
        <MapTiles layer="plan" />
        <Marker position={position} icon={getMarkerIcon(report.importance, report.status)} />
      </MapContainer>
    </div>
  )
}
