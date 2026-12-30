// One-off backfill of `reports.address` (spec §6.6) for the reports created
// before the column existed, or whose address could not be resolved since.
//
//   SUPABASE_URL=https://<ref>.supabase.co SUPABASE_SECRET_KEY=sb_secret_... \
//     node scripts/backfill-report-addresses.ts [--dry-run]
//
// Run it once per environment (staging, then production) after the
// 20261230100000_report_address migration is deployed there. The secret
// (service role) key comes from the Supabase dashboard; never commit it.
// Reverse geocodes through the Géoplateforme batch endpoint (needs network
// access to data.geopf.fr) and stores through `fill_report_addresses`, which
// only fills reports still at null and still at the geocoded point: safe to
// re-run, and safe while the app is in use. Reports whose lookup fails stay
// at null; the next transmission CSV export (or a re-run) resolves them.
import { createClient } from '@supabase/supabase-js'
import { POINTS_PER_BATCH, reverseGeocodeAddresses } from '../src/api/geocoding.ts'
import type { Database } from '../src/types/database.ts'

const url = process.env.SUPABASE_URL
const secretKey = process.env.SUPABASE_SECRET_KEY
const dryRun = process.argv.includes('--dry-run')

if (!url || !secretKey) {
  console.error('Set SUPABASE_URL and SUPABASE_SECRET_KEY (service role key).')
  process.exit(1)
}

const supabase = createClient<Database>(url, secretKey, {
  auth: { persistSession: false, autoRefreshToken: false },
})

// Each pass reads the first reports still at null. Filled ones drop out of
// the next read; the ids of those that could not be resolved are skipped so
// the loop ends.
const unresolved = new Set<string>()
let filledTotal = 0
let emptyTotal = 0

for (;;) {
  let query = supabase
    .from('reports_public')
    .select('id, lat, lng')
    .is('address', null)
    .order('id')
    .limit(POINTS_PER_BATCH)
  if (unresolved.size > 0) query = query.not('id', 'in', `(${[...unresolved].join(',')})`)
  const { data, error } = await query
  if (error) throw error
  if (data.length === 0) break

  const points = data.flatMap((row) =>
    row.id !== null && row.lat !== null && row.lng !== null
      ? [{ id: row.id, lat: row.lat, lng: row.lng }]
      : [],
  )
  let found: Map<string, string>
  try {
    found = await reverseGeocodeAddresses(points)
  } catch (lookupError) {
    console.error('Reverse geocoding failed, stopping here:', lookupError)
    break
  }

  const items = points.flatMap((point) => {
    const address = found.get(point.id)
    if (address === undefined) {
      unresolved.add(point.id)
      return []
    }
    return [{ ...point, address }]
  })
  emptyTotal += items.filter((item) => item.address === '').length

  if (dryRun) {
    for (const item of items.slice(0, 10)) console.log(item.id, JSON.stringify(item.address))
    console.log(`(dry run) ${items.length} addresses resolved in this batch, nothing stored.`)
    break
  }
  if (items.length > 0) {
    const { data: filled, error: fillError } = await supabase.rpc('fill_report_addresses', {
      p_items: items,
    })
    if (fillError) throw fillError
    filledTotal += filled
    // A report moved during the lookup is not filled: try it again.
  }
  console.log(`Batch of ${points.length}: ${items.length} resolved.`)
  if (items.length === 0) break
}

console.log(
  `Done: ${filledTotal} reports filled (${emptyTotal} with no French address nearby), ` +
    `${unresolved.size} still unresolved.`,
)
