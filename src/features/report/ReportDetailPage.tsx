import { Link, useNavigate } from 'react-router-dom'
import { BackLink } from '../../components/BackLink'
import { fr } from '../../i18n/fr'
import { useAuth } from '../auth/useAuth'
import { ReportDetail } from './ReportDetail'

/** Detail page (spec §6.3): the report content under a back link row. Reached by a direct
 * or shared link, from another page, or on mobile; on desktop the map opens the same
 * content in a modal instead (`ReportDetailModal`). */
export function ReportDetailPage({ reportId }: { reportId: string }) {
  const { user } = useAuth()
  const navigate = useNavigate()

  return (
    <ReportDetail
      reportId={reportId}
      onDeleted={() => navigate('/', { replace: true })}
      header={
        <div className="flex items-center justify-between">
          <BackLink />
          <Link
            to={user ? '/me' : '/login'}
            className="text-sm font-medium text-teal-700 hover:underline"
          >
            {user ? fr.auth.mySpace : fr.auth.signIn}
          </Link>
        </div>
      }
    />
  )
}
