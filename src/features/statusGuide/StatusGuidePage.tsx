import { BackLink } from '../../components/BackLink'
import { fr } from '../../i18n/fr'
import { StatusGuide } from './StatusGuide'

/** Public guide to report statuses and roles (`/statuts`, spec §6.1), opened
 * from the map's "À propos" sheet. The content is `StatusGuide`, which
 * `/admin`'s help tab shows too. No auth guard. */
export function StatusGuidePage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-4">
      <BackLink />
      <h1 className="mt-4 mb-2 text-xl font-semibold text-neutral-900">{fr.statusGuide.title}</h1>
      <StatusGuide />
    </div>
  )
}
