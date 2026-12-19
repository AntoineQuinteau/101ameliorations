// Report detail URLs (spec §6.3): the canonical `/s45783`, and the spellings
// that are permanently redirected to it — `/S45783` (or zero-padded, or with
// a trailing slash), and the legacy `/k/<uuid>` of links shared before
// reports had a short number.
//
// Same rule as the rest of this Worker: never a point of failure. A legacy
// link the Worker cannot resolve (unknown report, Supabase down, timeout)
// falls through to the app shell, whose own `/k/:id` route redirects or says
// "Signalement introuvable".

import type { Env } from './index'

const REPORT_REF_PATH_PATTERN = /^\/[sS](\d{1,15})\/?$/
const LEGACY_REPORT_PATH_PATTERN = /^\/k\/([0-9a-f-]{36})\/?$/i
const FETCH_TIMEOUT_MS = 1500

/** The report number a detail path names, and whether the path is already the
 * canonical `/s<number>`. Null for any other path. */
export function parseReportRefPath(
  pathname: string,
): { number: number; canonical: boolean } | null {
  const match = REPORT_REF_PATH_PATTERN.exec(pathname)
  if (!match) return null
  const number = Number(match[1])
  return { number, canonical: pathname === reportPath(number) }
}

export function reportPath(number: number): string {
  return `/s${number}`
}

function permanentRedirect(url: URL, pathname: string): Response {
  const location = new URL(url)
  location.pathname = pathname
  return new Response(null, {
    status: 301,
    // A number never changes, but a day rather than forever keeps a mistake
    // here from sticking in browsers.
    headers: { location: location.toString(), 'cache-control': 'public, max-age=86400' },
  })
}

/** The number of the report with this uuid, or null when it isn't found or the
 * read fails. */
export async function fetchLegacyReportNumber(env: Env, reportId: string): Promise<number | null> {
  if (!env.SUPABASE_URL || !env.SUPABASE_PUBLISHABLE_KEY) {
    console.warn('report-path: SUPABASE_URL or SUPABASE_PUBLISHABLE_KEY is missing')
    return null
  }
  try {
    const response = await fetch(
      `${env.SUPABASE_URL}/rest/v1/reports_public?id=eq.${reportId}&select=number`,
      {
        headers: {
          apikey: env.SUPABASE_PUBLISHABLE_KEY,
          authorization: `Bearer ${env.SUPABASE_PUBLISHABLE_KEY}`,
        },
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      },
    )
    if (!response.ok) {
      console.warn(`report-path: legacy read failed with HTTP ${response.status}`, { reportId })
      return null
    }
    const [report] = await response.json<Array<{ number: number }>>()
    return report ? report.number : null
  } catch (error) {
    console.warn('report-path: legacy read threw', { reportId, error: String(error) })
    return null
  }
}

/** A 301 to the canonical `/s<number>` for a non-canonical or legacy detail
 * path, or null when the request isn't one (or a legacy link can't be
 * resolved): the caller then carries on as usual. Query string and fragment
 * are kept. */
export async function handleReportPathRedirect(
  request: Request,
  env: Env,
): Promise<Response | null> {
  if (request.method !== 'GET' && request.method !== 'HEAD') return null
  const url = new URL(request.url)

  const ref = parseReportRefPath(url.pathname)
  if (ref) return ref.canonical ? null : permanentRedirect(url, reportPath(ref.number))

  const legacy = LEGACY_REPORT_PATH_PATTERN.exec(url.pathname)
  if (!legacy) return null
  const number = await fetchLegacyReportNumber(env, legacy[1])
  return number === null ? null : permanentRedirect(url, reportPath(number))
}
