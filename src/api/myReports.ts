import { supabase } from '../lib/supabase'
import { reportFromRow, type Report } from '../types/report'

/** All reports authored by the given user, most recent first — including
 * rejected/duplicate/old-resolved ones (unlike the map's bbox RPC): on `/me`
 * the user should see everything they filed. */
export async function fetchReportsByAuthor(authorId: string): Promise<Report[]> {
  const { data, error } = await supabase
    .from('reports_public')
    .select('*')
    .eq('author_id', authorId)
    .order('created_at', { ascending: false })
  if (error) throw error
  return data.map(reportFromRow)
}
