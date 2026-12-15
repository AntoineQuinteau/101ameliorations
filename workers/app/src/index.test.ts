import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fetchKlashPreview, type Env } from './index'

const env = {
  ASSETS: {} as Fetcher,
  SUPABASE_URL: 'https://example.supabase.co',
  SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test',
} satisfies Env

const KLASH_ID = '50979f48-f3ea-4c86-ad04-f52f95fbe827'
const KLASH = { title: 'Piste coupée', description: 'Travaux sans déviation' }
const PHOTO = { storage_path: 'abc/photo.jpg' }

type Reply = unknown[] | Error | number

/** Stubs PostgREST: one reply for the klash read, one for the photo read. Each
 * read stays pending until `release()`, so a test can observe which reads
 * were started before any of them resolved. */
function stubSupabase(klash: Reply, photo: Reply) {
  const pending: Array<() => void> = []
  const fetchMock = vi.fn((input: string) => {
    const reply = input.includes('/klash_photos?') ? photo : klash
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

async function preview(klash: Reply, photo: Reply) {
  const { release } = stubSupabase(klash, photo)
  const result = fetchKlashPreview(env, KLASH_ID)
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

describe('fetchKlashPreview', () => {
  it('starts the klash and photo reads together, before either resolves', async () => {
    const { fetchMock, release } = stubSupabase([KLASH], [PHOTO])
    const result = fetchKlashPreview(env, KLASH_ID)
    await Promise.resolve()

    const urls = fetchMock.mock.calls.map(([input]) => input)
    expect(urls).toHaveLength(2)
    expect(urls.some((u) => u.includes('/klashes_public?'))).toBe(true)
    expect(urls.some((u) => u.includes('/klash_photos?'))).toBe(true)

    release()
    expect(await result).toEqual({
      ...KLASH,
      imageUrl: `${env.SUPABASE_URL}/storage/v1/object/public/klash-photos/${PHOTO.storage_path}`,
    })
  })

  it('keeps the preview without an image when the klash has no photo', async () => {
    expect(await preview([KLASH], [])).toEqual({ ...KLASH, imageUrl: null })
    expect(console.warn).not.toHaveBeenCalled()
  })

  it.each([
    ['http error', 500],
    ['network failure', new Error('down')],
  ])('keeps the preview without an image on a photo %s, and warns', async (_name, photo) => {
    expect(await preview([KLASH], photo)).toEqual({ ...KLASH, imageUrl: null })
    expect(console.warn).toHaveBeenCalledOnce()
  })

  it('returns null for a missing klash, whatever the photo read gave', async () => {
    expect(await preview([], [PHOTO])).toBeNull()
  })

  it('returns null and warns when the klash read fails', async () => {
    expect(await preview(500, [PHOTO])).toBeNull()
    expect(console.warn).toHaveBeenCalledOnce()
  })

  it('rejects when the klash read throws, without an unhandled photo rejection', async () => {
    await expect(preview(new Error('down'), new Error('down'))).rejects.toThrow('down')
  })

  it('returns null without Supabase configured, and reads nothing', async () => {
    const { fetchMock } = stubSupabase([KLASH], [PHOTO])
    expect(await fetchKlashPreview({ ...env, SUPABASE_URL: '' }, KLASH_ID)).toBeNull()
    expect(fetchMock).not.toHaveBeenCalled()
  })
})
