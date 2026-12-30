import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  parseReverseCsv,
  reverseGeocodeAddress,
  reverseGeocodeAddresses,
  splitCsvLine,
} from './geocoding'

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('splitCsvLine', () => {
  it('splits on semicolons and honours quotes', () => {
    expect(splitCsvLine('a;"b;c";"d ""e""";')).toEqual(['a', 'b;c', 'd "e"', ''])
  })
})

describe('parseReverseCsv', () => {
  const header = 'id;lat;lon;result_name;result_distance;result_status'

  it('reads the address of each point, empty when not found or too far', () => {
    const result = parseReverseCsv(
      [
        header,
        'a;43.4832;-1.4746;7 Avenue Jean Rostand;40;ok',
        'b;43.3128;-1.9812;;;not-found',
        'c;43.95;-1.30;Allée des Corciers;250;ok',
        'd;43.9;-1.3;;;error',
        '',
      ].join('\r\n'),
    )
    expect([...result]).toEqual([
      ['a', '7 Avenue Jean Rostand'],
      ['b', ''],
      ['c', ''],
    ])
  })

  it('refuses an answer without the expected columns', () => {
    expect(() => parseReverseCsv('id;lat;lon\na;1;2')).toThrow()
  })
})

describe('reverseGeocodeAddress', () => {
  it('returns the nearest address', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            features: [{ properties: { name: '7 Avenue Jean Rostand', distance: 40 } }],
          }),
        ),
      ),
    )
    await expect(reverseGeocodeAddress(43.4832, -1.4746)).resolves.toBe('7 Avenue Jean Rostand')
  })

  it('returns an empty address when nothing is found (Spanish side)', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response(JSON.stringify({ features: [] }))),
    )
    await expect(reverseGeocodeAddress(43.31, -1.98)).resolves.toBe('')
  })

  it('returns null when the lookup fails', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))
    await expect(reverseGeocodeAddress(43.48, -1.47)).resolves.toBeNull()
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('', { status: 503 })))
    await expect(reverseGeocodeAddress(43.48, -1.47)).resolves.toBeNull()
  })
})

describe('reverseGeocodeAddresses', () => {
  it('sends the points as a CSV file and reads the answer', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(
        new Response(
          'id;lat;lon;result_name;result_distance;result_status\nk1;43.48;-1.47;7 Avenue Jean Rostand;40;ok\n',
        ),
      )
    vi.stubGlobal('fetch', fetchMock)
    const result = await reverseGeocodeAddresses([{ id: 'k1', lat: 43.48, lng: -1.47 }])
    expect(result.get('k1')).toBe('7 Avenue Jean Rostand')
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(url).toBe('https://data.geopf.fr/geocodage/reverse/csv')
    const data = (init.body as FormData).get('data') as File
    // jsdom's File has no text(): read it the browser way.
    const text = await new Promise<string>((resolve) => {
      const reader = new FileReader()
      reader.onload = () => resolve(String(reader.result))
      reader.readAsText(data)
    })
    expect(text).toBe('id;lat;lon\nk1;43.48;-1.47')
  })

  it('throws when the whole request fails', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('', { status: 429 })))
    await expect(reverseGeocodeAddresses([{ id: 'k1', lat: 43.48, lng: -1.47 }])).rejects.toThrow()
  })
})
