import { useEffect } from 'react'
import { useMap } from 'react-leaflet'

/** Recentres the map imperatively when `position` is set. `<MapContainer
 * center>` only applies at construction time (still true in react-leaflet 5 —
 * same caveat `MapLayerZoom`'s docblock already notes for `maxZoom`), so a
 * position set *after* mount needs an explicit `map.setView` or the view
 * never follows it.
 *
 * Deliberately driven by a separate prop, not the pin's own `position`
 * state directly: that also updates on every ordinary drag
 * (`DraggablePin`), and recentring on every drag would yank the view out
 * from under the user mid-gesture. `NewReportPage` only sets this for the
 * programmatic jumps that move the pin somewhere the view may not be
 * showing: the mount-time GPS fix (the map was built around the default
 * centre), a photo's position, and resuming a draft saved far from the
 * incoming `?lat=&lng=`. */
export function MapRecenter({ position }: { position: [number, number] | null }) {
  const map = useMap()

  useEffect(() => {
    if (position) map.setView(position, map.getZoom())
  }, [map, position])

  return null
}
