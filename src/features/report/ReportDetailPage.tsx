import { Link, useNavigate } from 'react-router-dom'
import { BackLink } from '../../components/BackLink'
import { fr } from '../../i18n/fr'
import { useAuth } from '../auth/useAuth'
import { ReportDetail } from './ReportDetail'

/** The detail page's top row: back link, and the account link on the right. */
export function ReportPageHeader() {
  const { user } = useAuth()
  return (
    <div className="flex items-center justify-between">
      <BackLink />
      <Link
        to={user ? '/me' : '/login'}
        className="text-sm font-medium text-teal-700 hover:underline"
      >
        {user ? fr.auth.mySpace : fr.auth.signIn}
      </Link>
    </div>
  )
}

/** Detail page (spec §6.3): the report content under a back link row. Reached by a direct
 * or shared link, from another page, or on mobile; on desktop the map opens the same
 * content in a modal instead (`ReportDetailModal`). */
export function ReportDetailPage({ reportNumber }: { reportNumber: number }) {
  const navigate = useNavigate()

  return (
    <ReportDetail
      reportNumber={reportNumber}
      onDeleted={() => navigate('/', { replace: true })}
      header={<ReportPageHeader />}
    />
  )
}
