import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { handleReportPathRedirect, parseReportRefPath } from './reportPath'
import type { Env } from './index'

const env = {
  ASSETS: {} as Fetcher,
  SUPABASE_URL: 'https://example.supabase.co',
  SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test',
} satisfies Env

const REPORT_ID = '50979f48-f3ea-4c86-ad04-f52f95fbe827'

function stubReportRead(rows: unknown[] | Error | 'http-error') {
  const fetchMock = vi.fn<(input: string) => Promise<Response>>(async () => {
    if (rows instanceof Error) throw rows
    if (rows === 'http-error') return new Response('boom', { status: 500 })
    return new Response(JSON.stringify(rows), { status: 200 })
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

function request(path: string, init?: RequestInit) {
  return new Request(`https://101ameliorations.org${path}`, init)
}

beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => {})
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('parseReportRefPath', () => {
  it('reads the canonical path', () => {
    expect(parseReportRefPath('/s45783')).toEqual({ number: 45783, canonical: true })
  })

  it('flags uppercase, zero-padded and trailing-slash spellings as non-canonical', () => {
    for (const path of ['/S45783', '/s045783', '/s45783/']) {
      expect(parseReportRefPath(path)).toEqual({ number: 45783, canonical: false })
    }
  })

  it('ignores every other path', () => {
    for (const path of ['/', '/s', '/sw.js', '/settings', '/s12a', '/s/12', '/r/s12']) {
      expect(parseReportRefPath(path)).toBeNull()
    }
  })
})

describe('handleReportPathRedirect', () => {
  it('leaves the canonical path and unrelated paths alone, reading nothing', async () => {
    const fetchMock = stubReportRead([])
    expect(await handleReportPathRedirect(request('/s45783'), env)).toBeNull()
    expect(await handleReportPathRedirect(request('/r/abc'), env)).toBeNull()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('permanently redirects a non-canonical spelling, keeping the query string', async () => {
    const response = await handleReportPathRedirect(request('/S45783?utm_source=x'), env)
    expect(response?.status).toBe(301)
    expect(response?.headers.get('location')).toBe(
      'https://101ameliorations.org/s45783?utm_source=x',
    )
  })

  it('permanently redirects a legacy /k/<uuid> link to its report number', async () => {
    const fetchMock = stubReportRead([{ number: 12 }])
    const response = await handleReportPathRedirect(request(`/k/${REPORT_ID}`), env)
    expect(response?.status).toBe(301)
    expect(response?.headers.get('location')).toBe('https://101ameliorations.org/s12')
    expect(fetchMock.mock.calls[0][0]).toContain(`/reports_public?id=eq.${REPORT_ID}&select=number`)
  })

  it.each([
    ['an unknown report', [] as unknown[]],
    ['an http error', 'http-error' as const],
    ['a network failure', new Error('down')],
  ])('falls through to the app on %s', async (_name, rows) => {
    stubReportRead(rows)
    expect(await handleReportPathRedirect(request(`/k/${REPORT_ID}`), env)).toBeNull()
  })

  it('falls through without Supabase configured, reading nothing', async () => {
    const fetchMock = stubReportRead([{ number: 12 }])
    const response = await handleReportPathRedirect(request(`/k/${REPORT_ID}`), {
      ...env,
      SUPABASE_URL: '',
    })
    expect(response).toBeNull()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('ignores non-GET requests', async () => {
    expect(await handleReportPathRedirect(request('/S1', { method: 'POST' }), env)).toBeNull()
  })
})
