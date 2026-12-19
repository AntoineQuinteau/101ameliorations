import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fetchReportPreview, type Env } from './index'

const env = {
  ASSETS: {} as Fetcher,
  SUPABASE_URL: 'https://example.supabase.co',
  SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test',
} satisfies Env

const REPORT_NUMBER = 45783
const REPORT = { title: 'Piste coupée', description: 'Travaux sans déviation' }
const PHOTO = { storage_path: 'abc/photo.jpg' }

type Reply = unknown[] | Error | number

/** Stubs PostgREST: one reply for the report read, one for the photo read. Each
 * read stays pending until `release()`, so a test can observe which reads
 * were started before any of them resolved. */
function stubSupabase(report: Reply, photo: Reply) {
  const pending: Array<() => void> = []
  const fetchMock = vi.fn((input: string) => {
    const reply = input.includes('/report_photos?') ? photo : report
    return new Promise<Response>((resolve, reject) => {
      pending.push(() => {
        if (reply instanceof Error) reject(reply)
        else if (typeof reply === 'number') resolve(new Response('boom', { status: reply }))
        else resolve(new Response(JSON.stringify(reply), { status: 200 }))
      })
    })
  })
  vi.stubGlobal('fetch', fetchMock)
  const release = () => pending.splice(0).forEach((settle) => settle())
  return { fetchMock, release }
}

async function preview(report: Reply, photo: Reply) {
  const { release } = stubSupabase(report, photo)
  const result = fetchReportPreview(env, REPORT_NUMBER)
  await Promise.resolve()
  release()
  return result
}

beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => {})
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('fetchReportPreview', () => {
  it('starts the report and photo reads together, before either resolves', async () => {
    const { fetchMock, release } = stubSupabase([REPORT], [PHOTO])
    const result = fetchReportPreview(env, REPORT_NUMBER)
    await Promise.resolve()

    const urls = fetchMock.mock.calls.map(([input]) => input)
    expect(urls).toHaveLength(2)
    expect(urls.some((u) => u.includes('/reports_public?number=eq.45783&'))).toBe(true)
    expect(
      urls.some((u) => u.includes('/report_photos?') && u.includes('reports.number=eq.45783')),
    ).toBe(true)

    release()
    expect(await result).toEqual({
      ...REPORT,
      imageUrl: `${env.SUPABASE_URL}/storage/v1/object/public/klash-photos/${PHOTO.storage_path}`,
    })
  })

  it('keeps the preview without an image when the report has no photo', async () => {
    expect(await preview([REPORT], [])).toEqual({ ...REPORT, imageUrl: null })
    expect(console.warn).not.toHaveBeenCalled()
  })

  it.each([
    ['http error', 500],
    ['network failure', new Error('down')],
  ])('keeps the preview without an image on a photo %s, and warns', async (_name, photo) => {
    expect(await preview([REPORT], photo)).toEqual({ ...REPORT, imageUrl: null })
    expect(console.warn).toHaveBeenCalledOnce()
  })

  it('returns null for a missing report, whatever the photo read gave', async () => {
    expect(await preview([], [PHOTO])).toBeNull()
  })

  it('returns null and warns when the report read fails', async () => {
    expect(await preview(500, [PHOTO])).toBeNull()
    expect(console.warn).toHaveBeenCalledOnce()
  })

  it('rejects when the report read throws, without an unhandled photo rejection', async () => {
    await expect(preview(new Error('down'), new Error('down'))).rejects.toThrow('down')
  })

  it('returns null without Supabase configured, and reads nothing', async () => {
    const { fetchMock } = stubSupabase([REPORT], [PHOTO])
    expect(await fetchReportPreview({ ...env, SUPABASE_URL: '' }, REPORT_NUMBER)).toBeNull()
    expect(fetchMock).not.toHaveBeenCalled()
  })
})
