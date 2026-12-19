import { useQuery } from '@tanstack/react-query'
import { fetchComments } from '../../api/comments'
import { commentKeys } from '../../api/queryKeys'

/** Chronological comments on a report (spec §6.3). */
export function useComments(reportId: string) {
  return useQuery({
    queryKey: commentKeys.byReport(reportId),
    queryFn: () => fetchComments(reportId),
    enabled: Boolean(reportId),
  })
}
