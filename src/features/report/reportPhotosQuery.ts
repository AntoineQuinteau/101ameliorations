import { queryOptions } from '@tanstack/react-query'
import { fetchReportPhotos } from '../../api/reportPhotos'
import { reportKeys } from '../../api/queryKeys'

/** The photos of a report, shared by everything that reads them (gallery, editor) and by
 * the map's hover prefetch, so they all hit one cache entry. */
export function reportPhotosQuery(reportId: string) {
  return queryOptions({
    queryKey: reportKeys.photos(reportId),
    queryFn: () => fetchReportPhotos(reportId),
  })
}
