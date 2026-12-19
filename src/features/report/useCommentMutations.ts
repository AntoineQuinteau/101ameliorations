import { useMutation, useQueryClient } from '@tanstack/react-query'
import { createComment, deleteComment, hideComment, updateComment } from '../../api/comments'
import { commentKeys, reportKeys } from '../../api/queryKeys'
import { useAuth } from '../auth/useAuth'

/** Invalidates both the comment list and the report detail: `comments_count`
 * lives on the report row, so a comment write also affects the detail query. */
function invalidateComments(queryClient: ReturnType<typeof useQueryClient>, reportId: string) {
  void queryClient.invalidateQueries({ queryKey: commentKeys.byReport(reportId) })
  void queryClient.invalidateQueries({ queryKey: reportKeys.detail(reportId) })
}

/** Posts a new comment on a report as the signed-in user. */
export function useCreateComment(reportId: string) {
  const { user } = useAuth()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (body: string) => {
      if (!user) throw new Error('Cannot comment while signed out')
      return createComment(reportId, user.id, body)
    },
    onSuccess: () => invalidateComments(queryClient, reportId),
  })
}

/** Edits one of the signed-in user's own comments. */
export function useUpdateComment(reportId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ commentId, body }: { commentId: string; body: string }) =>
      updateComment(commentId, body),
    onSuccess: () => invalidateComments(queryClient, reportId),
  })
}

/** Deletes one of the signed-in user's own comments. */
export function useDeleteComment(reportId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (commentId: string) => deleteComment(commentId),
    onSuccess: () => invalidateComments(queryClient, reportId),
  })
}

/** Hides or un-hides a comment (moderator/admin only — spec §5, §6.3). */
export function useHideComment(reportId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ commentId, hidden }: { commentId: string; hidden: boolean }) =>
      hideComment(commentId, hidden),
    onSuccess: () => invalidateComments(queryClient, reportId),
  })
}
