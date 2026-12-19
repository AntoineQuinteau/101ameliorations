import { Bike } from 'lucide-react'
import { fr } from '../../i18n/fr'
import { useTotalKlashCount } from './useTotalKlashCount'

/** Pill at the top centre of the map with the total number of reported klashs
 * (spec §6.1). Renders nothing until the count is known, or if it can't be
 * loaded: a missing figure is better than a wrong or flickering one.
 *
 * Purely informative, so it lets taps and drags through to the map. Below
 * 360px wide it switches to the short label: the full one needs about 200px
 * for a four-digit count, and the left and right button columns (12px margin
 * + 44px each, plus a little air) leave less than that on narrower phones. */
export function TotalKlashCounter() {
  const { data: count } = useTotalKlashCount()
  if (count === undefined) return null

  return (
    <div className="pointer-events-none absolute top-3 left-1/2 z-[1000] flex h-11 -translate-x-1/2 items-center gap-2 rounded-full bg-white/90 px-4 text-sm font-medium whitespace-nowrap text-neutral-700 shadow-md">
      <Bike aria-hidden className="size-5 shrink-0 text-teal-700" />
      <span className="max-[359px]:hidden">{fr.map.totalKlashes(count)}</span>
      <span className="min-[360px]:hidden">{fr.map.totalKlashesShort(count)}</span>
    </div>
  )
}
