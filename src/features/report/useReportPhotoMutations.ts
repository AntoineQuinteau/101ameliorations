import { useMutation, useQueryClient } from '@tanstack/react-query'
import { deleteReportPhoto, uploadReportPhoto } from '../../api/reportPhotos'
import { reportKeys } from '../../api/queryKeys'
import type { ReportPhoto } from '../../types/reportPhoto'
import { mapWithConcurrency } from '../../utils/mapWithConcurrency'
import type { CompressedPhoto } from '../../utils/photoCompression'
import { useAuth } from '../auth/useAuth'

// Same reasoning and value as ReportFormStep's PHOTO_CONCURRENCY / NewReportPage's
// PHOTO_UPLOAD_CONCURRENCY: bounded so several uploads don't all race the network at once.
const PHOTO_UPLOAD_CONCURRENCY = 4

/** Adds photos to an existing report from the edit form (spec §6.3
 * "Modifier"), immediately — not staged behind the form's save button (see
 * EditReportForm's docblock for why). A failed upload doesn't fail the
 * others: each is caught individually and the settled count is returned,
 * same pattern as NewReportPage's photo upload step. */
export function useAddReportPhotos(reportId: string) {
  const { user } = useAuth()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (photos: CompressedPhoto[]): Promise<{ failedCount: number }> => {
      if (!user) throw new Error('Cannot add photos while signed out')
      const results = await mapWithConcurrency(photos, PHOTO_UPLOAD_CONCURRENCY, async (photo) => {
        try {
          await uploadReportPhoto(reportId, user.id, photo)
          return { status: 'fulfilled' } as const
        } catch {
          return { status: 'rejected' } as const
        }
      })
      return { failedCount: results.filter((result) => result.status === 'rejected').length }
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: reportKeys.photos(reportId) })
    },
  })
}

/** Deletes one photo from the edit form (spec §6.3 "Modifier"): the
 * report's own author, the photo's own author, or staff. Immediate, like
 * useAddReportPhotos — see EditReportForm's docblock. */
export function useDeleteReportPhoto(reportId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (photo: Pick<ReportPhoto, 'id' | 'storagePath'>) => deleteReportPhoto(photo),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: reportKeys.photos(reportId) })
    },
  })
}
