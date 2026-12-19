import { fr } from '../../i18n/fr'
import { useTotalReportCount } from './useTotalReportCount'

/** Pill at the top centre of the map with the total number of reports (spec
 * §6.1), the figure highlighted in a large teal badge. Renders nothing until
 * the count is known, or if it can't be loaded: a missing figure is better
 * than a wrong or flickering one.
 *
 * Purely informative, so it lets taps and drags through to the map. From
 * 1 000 on the figure is compact ("1,7k"), which keeps the pill narrow enough
 * to sit between the side button columns even on a 320px phone. Screen
 * readers get the exact count instead of the compact one. */
export function TotalReportCounter() {
  const { data: count } = useTotalReportCount()
  if (count === undefined) return null

  return (
    <div className="pointer-events-none absolute top-3 left-1/2 z-[1000] flex h-11 -translate-x-1/2 items-center gap-2 rounded-full bg-white/90 py-1 pr-4 pl-1 whitespace-nowrap shadow-md">
      <span
        aria-hidden
        className="flex h-9 min-w-9 items-center justify-center rounded-full bg-teal-700 px-2.5 text-xl leading-none font-bold text-white tabular-nums"
      >
        {fr.map.totalReportsCount(count)}
      </span>
      <span aria-hidden className="text-sm font-semibold text-neutral-800">
        {fr.map.totalReportsLabel(count)}
      </span>
      <span className="sr-only">{fr.map.totalReportsExact(count)}</span>
    </div>
  )
}
