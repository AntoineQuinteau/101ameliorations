import { z } from 'zod'

// Reverse geocoding against the French Géoplateforme (IGN), which serves the
// Base Adresse Nationale: free, no key, CORS open to any origin, 50 requests
// per second per IP. French addresses only: a point on the Spanish side of
// the service area comes back "not found". Used for the address of a report
// (spec §6.6, transmission CSV).
const REVERSE_URL = 'https://data.geopf.fr/geocodage/reverse'
const REVERSE_CSV_URL = 'https://data.geopf.fr/geocodage/reverse/csv'

/** Beyond this distance the nearest BAN address no longer describes the
 * point (open country, a beach): the report gets no address. */
export const MAX_ADDRESS_DISTANCE_M = 200

/** Points per batch request. The service takes larger files, but an admin
 * selection never goes past 1000 and one request per 1000 keeps each fast. */
export const POINTS_PER_BATCH = 1000

/** The outcome of a lookup: a "number street" string, `''` when there is no
 * French address near the point, `null` when the lookup itself failed. */
export type AddressLookup = string | null

export interface GeocodePoint {
  id: string
  lat: number
  lng: number
}

const reverseResponseSchema = z.object({
  features: z.array(
    z.object({
      properties: z.object({ name: z.string(), distance: z.number().optional() }),
    }),
  ),
})

function addressFrom(name: string | undefined, distance: number | undefined): string {
  if (!name || distance === undefined || distance > MAX_ADDRESS_DISTANCE_M) return ''
  return name.trim()
}

/** The address of one point, for a report being created. Never throws: a
 * failure (offline, timeout, service down) gives `null`, so the report is
 * created anyway and its address resolved later (at export). */
export async function reverseGeocodeAddress(
  lat: number,
  lng: number,
  timeoutMs = 3000,
): Promise<AddressLookup> {
  const params = new URLSearchParams({
    lat: String(lat),
    lon: String(lng),
    index: 'address',
    limit: '1',
  })
  try {
    const response = await fetch(`${REVERSE_URL}?${params}`, {
      signal: AbortSignal.timeout(timeoutMs),
    })
    if (!response.ok) return null
    const [feature] = reverseResponseSchema.parse(await response.json()).features
    return addressFrom(feature?.properties.name, feature?.properties.distance)
  } catch {
    return null
  }
}

/** Splits one line of the service's `;`-separated CSV, honouring quotes
 * (a field holding the separator or a quote comes back quoted). */
export function splitCsvLine(line: string): string[] {
  const fields: string[] = []
  let field = ''
  let quoted = false
  for (let index = 0; index < line.length; index += 1) {
    const char = line[index]
    if (quoted) {
      if (char === '"' && line[index + 1] === '"') {
        field += '"'
        index += 1
      } else if (char === '"') {
        quoted = false
      } else {
        field += char
      }
    } else if (char === '"') {
      quoted = true
    } else if (char === ';') {
      fields.push(field)
      field = ''
    } else {
      field += char
    }
  }
  fields.push(field)
  return fields
}

/** Reads the batch endpoint's answer into id -> address. A row whose
 * `result_status` is neither "ok" nor "not-found" (an error on that line)
 * is left out: its lookup failed. */
export function parseReverseCsv(csv: string): Map<string, string> {
  const [headerLine, ...rows] = csv.split(/\r?\n/).filter((line) => line.length > 0)
  const result = new Map<string, string>()
  if (!headerLine) return result
  const header = splitCsvLine(headerLine)
  const column = (name: string) => header.indexOf(name)
  const [idAt, nameAt, distanceAt, statusAt] = [
    column('id'),
    column('result_name'),
    column('result_distance'),
    column('result_status'),
  ]
  if ([idAt, nameAt, distanceAt, statusAt].includes(-1)) {
    throw new Error('unexpected reverse geocoding CSV header')
  }
  for (const line of rows) {
    const fields = splitCsvLine(line)
    const id = fields[idAt]
    const status = fields[statusAt]
    if (!id) continue
    if (status === 'not-found') {
      result.set(id, '')
    } else if (status === 'ok') {
      const distance = fields[distanceAt] ? Number(fields[distanceAt]) : undefined
      result.set(id, addressFrom(fields[nameAt], distance))
    }
  }
  return result
}

/** The addresses of up to `POINTS_PER_BATCH` points in one request to the
 * batch endpoint. Points missing from the result failed; throws when the
 * whole request fails. */
export async function reverseGeocodeAddresses(
  points: readonly GeocodePoint[],
  timeoutMs = 20000,
): Promise<Map<string, string>> {
  if (points.length === 0) return new Map()
  if (points.length > POINTS_PER_BATCH) throw new Error('too many points for one batch')
  const csv = ['id;lat;lon', ...points.map((point) => `${point.id};${point.lat};${point.lng}`)]
  const form = new FormData()
  form.append('data', new Blob([csv.join('\n')], { type: 'text/csv' }), 'points.csv')
  form.append('index', 'address')
  form.append('lat', 'lat')
  form.append('lon', 'lon')
  for (const column of ['result_name', 'result_distance', 'result_status']) {
    form.append('result_columns', column)
  }
  const response = await fetch(REVERSE_CSV_URL, {
    method: 'POST',
    body: form,
    signal: AbortSignal.timeout(timeoutMs),
  })
  if (!response.ok) throw new Error(`reverse geocoding failed: HTTP ${response.status}`)
  return parseReverseCsv(await response.text())
}
