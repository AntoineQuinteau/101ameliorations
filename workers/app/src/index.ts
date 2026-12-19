// Also answers /r/:slug (campaign short links, see ./redirect.ts),
// /ios-manifest.webmanifest (see ./manifest.ts), and the redirects of the
// non-canonical and legacy report URLs to /s<number> (see ./reportPath.ts).
//
// Rewrites the Open Graph / Twitter tags on /s<number> (spec §6.3, §9.8) so a
// shared link previews with the report's own title, description and photo —
// something a client-side SPA cannot do itself, since crawlers never run
// its JS. Every other route falls through to the normal asset pipeline
// unchanged (see wrangler.jsonc's `assets.run_worker_first`, scoped to the
// paths above).
//
// This is a bonus, never a point of failure for the page: any error —
// report not found, Supabase unreachable, a timeout, missing env vars —
// falls back to serving the shell untouched, with its static default tags
// (see index.html).

import { handleIosManifest } from './manifest'
import { handleCampaignRedirect } from './redirect'
import { handleReportPathRedirect, parseReportRefPath } from './reportPath'

export interface Env {
  ASSETS: Fetcher
  SUPABASE_URL: string
  SUPABASE_PUBLISHABLE_KEY: string
}

const FETCH_TIMEOUT_MS = 1500
const SITE_NAME = '101améliorations'
// Mirrors src/i18n/fr.ts's fr.app.tagline — see vite.config.ts for why this
// can't just import that file (separate TypeScript project roots).
const FALLBACK_DESCRIPTION =
  'Signalement des problèmes sur les voies cyclables du Pays basque et du sud des Landes.'

interface ReportPreview {
  title: string
  description: string | null
  imageUrl: string | null
}

interface ReportPreviewRow {
  title: string
  description: string | null
}

interface ReportPhotoRow {
  storage_path: string
}

function escapeHtmlAttribute(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')
}

/** Reads the report's first photo, or `null` when it has none or the read fails:
 * a report with no photo (or a hiccup fetching one) still gets a preview, just
 * without an image — not worth failing the whole thing over. Filters on the
 * report's number through an embedded `reports` join, so it needs no uuid and
 * can run alongside the report read. */
async function fetchFirstPhotoUrl(
  env: Env,
  reportNumber: number,
  init: RequestInit,
): Promise<string | null> {
  try {
    const photoResponse = await fetch(
      `${env.SUPABASE_URL}/rest/v1/report_photos?select=storage_path,reports!inner()&reports.number=eq.${reportNumber}&order=created_at.asc&limit=1`,
      init,
    )
    if (!photoResponse.ok) {
      console.warn(`og-preview: photo read failed with HTTP ${photoResponse.status}`, {
        reportNumber,
      })
      return null
    }
    const [photo] = await photoResponse.json<ReportPhotoRow[]>()
    return photo
      ? `${env.SUPABASE_URL}/storage/v1/object/public/klash-photos/${photo.storage_path}`
      : null
  } catch (error) {
    console.warn('og-preview: photo read threw', { reportNumber, error: String(error) })
    return null
  }
}

/** Reads the report's title/description and, if it has one, its first photo —
 * straight from PostgREST with the anon key, the same read a visitor's own
 * browser is allowed under RLS. Both reads run in parallel: the photo is only
 * used once the report itself came back. Returns `null` for anything that isn't
 * a clean, complete read of the report: a missing report, a network error, a
 * timeout. */
export async function fetchReportPreview(
  env: Env,
  reportNumber: number,
): Promise<ReportPreview | null> {
  if (!env.SUPABASE_URL || !env.SUPABASE_PUBLISHABLE_KEY) {
    console.warn('og-preview: SUPABASE_URL or SUPABASE_PUBLISHABLE_KEY is missing')
    return null
  }

  const init: RequestInit = {
    headers: {
      apikey: env.SUPABASE_PUBLISHABLE_KEY,
      authorization: `Bearer ${env.SUPABASE_PUBLISHABLE_KEY}`,
    },
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  }

  // Started before awaiting the report so both round trips overlap; it never
  // rejects, so it cannot surface as an unhandled rejection when the report
  // read below returns early.
  const imageUrlPromise = fetchFirstPhotoUrl(env, reportNumber, init)

  const reportResponse = await fetch(
    `${env.SUPABASE_URL}/rest/v1/reports_public?number=eq.${reportNumber}&select=title,description`,
    init,
  )
  if (!reportResponse.ok) {
    console.warn(`og-preview: report read failed with HTTP ${reportResponse.status}`, {
      reportNumber,
    })
    return null
  }
  const [report] = await reportResponse.json<ReportPreviewRow[]>()
  if (!report) return null

  return { title: report.title, description: report.description, imageUrl: await imageUrlPromise }
}

export default {
  async fetch(request, env): Promise<Response> {
    const campaignRedirect = await handleCampaignRedirect(request, env)
    if (campaignRedirect) return campaignRedirect

    const iosManifest = await handleIosManifest(request, env)
    if (iosManifest) return iosManifest

    const reportPathRedirect = await handleReportPathRedirect(request, env)
    if (reportPathRedirect) return reportPathRedirect

    const url = new URL(request.url)
    // Past the redirect above, a matching path is the canonical /s<number>.
    const ref = request.method === 'GET' ? parseReportRefPath(url.pathname) : null
    if (!ref) return env.ASSETS.fetch(request)

    const reportNumber = ref.number
    // The shell and the preview are independent: fetch them side by side.
    const [preview, shellResponse] = await Promise.all([
      fetchReportPreview(env, reportNumber).catch((error: unknown) => {
        console.warn('og-preview: report read threw', { reportNumber, error: String(error) })
        return null
      }),
      // Fetching the original request as-is, not `/index.html` directly: the
      // asset server's `not_found_handling: 'single-page-application'` serves
      // the shell for any unmatched path, but an *explicit* request for
      // `/index.html` instead hits its URL-normalization redirect (a
      // `/index.html` request is bounced to `/`) — this would otherwise send
      // every report link into a redirect loop back to the map.
      env.ASSETS.fetch(request),
    ])

    if (!preview) return shellResponse

    const title = `${preview.title} — ${SITE_NAME}`
    const description = preview.description?.trim() || FALLBACK_DESCRIPTION
    const imageUrl = preview.imageUrl ?? new URL('/og-image.png', url).toString()
    // HTMLRewriter escapes values passed to setInnerContent/setAttribute
    // itself — only this hand-built tag (there is no static og:url to
    // rewrite in place) needs manual escaping.
    const ogUrlTag = `<meta property="og:url" content="${escapeHtmlAttribute(url.toString())}">`

    const rewritten = new HTMLRewriter()
      .on('title', {
        element(element) {
          element.setInnerContent(title)
        },
      })
      .on('meta[name="description"]', {
        element(element) {
          element.setAttribute('content', description)
        },
      })
      .on('meta[property="og:title"]', {
        element(element) {
          element.setAttribute('content', title)
        },
      })
      .on('meta[property="og:description"]', {
        element(element) {
          element.setAttribute('content', description)
        },
      })
      .on('meta[property="og:image"]', {
        element(element) {
          element.setAttribute('content', imageUrl)
        },
      })
      .on('head', {
        element(element) {
          element.append(ogUrlTag, { html: true })
        },
      })
      .transform(shellResponse)

    // The edge cache absorbs crawler bursts without freezing a stale title
    // for long — this is metadata for a preview, not the page itself.
    const response = new Response(rewritten.body, rewritten)
    response.headers.set('cache-control', 'public, max-age=0, s-maxage=300')
    return response
  },
} satisfies ExportedHandler<Env>
