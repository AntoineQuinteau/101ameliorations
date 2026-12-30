import { z } from 'zod'
import { supabase } from '../lib/supabase'
import { ADMIN_SELECTION_MAX } from './admin'
import { reportFromRow, type Report } from '../types/report'

// Reports per `in.(...)` filter on report_transmissions: a report has one row
// per transmission, and PostgREST caps a response at 1,000 rows
// (supabase/config.toml `max_rows`); 50 reports leave room for 20 each.
const REPORTS_PER_REQUEST = 50

function chunks<T>(items: readonly T[], size: number): T[][] {
  const result: T[][] = []
  for (let start = 0; start < items.length; start += size) {
    result.push(items.slice(start, start + size))
  }
  return result
}

export interface TransmissionDates {
  firstTransmittedAt: string | null
  lastTransmittedAt: string | null
}

const transmissionRowSchema = z.object({ report_id: z.string(), transmitted_at: z.string() })

/** Each report's first and last transmission (spec §4, transmission log), for
 * the transmission CSV and the reminder rule. Public read; reports never
 * transmitted get nulls. */
export async function fetchTransmissionDates(
  ids: readonly string[],
): Promise<Map<string, TransmissionDates>> {
  const dates = new Map<string, TransmissionDates>(
    ids.map((id) => [id, { firstTransmittedAt: null, lastTransmittedAt: null }]),
  )
  await Promise.all(
    chunks(ids, REPORTS_PER_REQUEST).map(async (chunk) => {
      const { data, error } = await supabase
        .from('report_transmissions')
        .select('report_id, transmitted_at')
        .in('report_id', chunk)
      if (error) throw error
      for (const row of data) {
        const parsed = transmissionRowSchema.parse(row)
        const entry = dates.get(parsed.report_id)
        if (!entry) continue
        if (entry.firstTransmittedAt === null || parsed.transmitted_at < entry.firstTransmittedAt) {
          entry.firstTransmittedAt = parsed.transmitted_at
        }
        if (entry.lastTransmittedAt === null || parsed.transmitted_at > entry.lastTransmittedAt) {
          entry.lastTransmittedAt = parsed.transmitted_at
        }
      }
    }),
  )
  return dates
}

/** The reports of a commune that a transmission may cover (spec §6.6): `new`
 * ones, and with `withReminders` the `transmitted` ones too (the reminder
 * delay is checked by the caller, once their dates are known). In reference
 * order, at most ADMIN_SELECTION_MAX, the RPC's own limit. */
export async function fetchTransmissionCandidates(
  inseeCode: string,
  withReminders: boolean,
): Promise<Report[]> {
  const { data, error } = await supabase
    .from('reports_public')
    .select('*')
    .eq('insee_code', inseeCode)
    .in('status', withReminders ? ['new', 'transmitted'] : ['new'])
    .order('number', { ascending: true })
    .range(0, ADMIN_SELECTION_MAX - 1)
  if (error) throw error
  return data.map(reportFromRow)
}

const transmitResultSchema = z.array(
  z.object({
    batch_id: z.string(),
    transmitted_count: z.number(),
    reminder_count: z.number(),
  }),
)

export interface TransmitResult {
  transmittedCount: number
  reminderCount: number
}

/** Records a transmission (spec §4 `transmit_reports`): `new` reports move to
 * `transmitted`, `transmitted` ones get a reminder. One transaction, all or
 * nothing. */
export async function transmitReports(
  ids: readonly string[],
  recipient: string,
  note: string | null,
): Promise<TransmitResult> {
  const { data, error } = await supabase.rpc('transmit_reports', {
    report_ids: [...ids],
    recipient,
    // The generated type has no null for a `default null` parameter, which
    // the RPC accepts (same cast as changeReportsStatus).
    note: note as string | undefined,
  })
  if (error) throw error
  const [row] = transmitResultSchema.parse(data)
  if (!row) throw new Error('transmit_reports returned no row')
  return { transmittedCount: row.transmitted_count, reminderCount: row.reminder_count }
}

const recipientRowSchema = z.object({ recipient: z.string() })

/** The recipients already used for reports of the commune, most recent
 * first: the "Destinataire" suggestions (spec §6.6). Staff only (RLS). */
export async function fetchTransmissionRecipients(inseeCode: string): Promise<string[]> {
  const { data, error } = await supabase.rpc('transmission_recipients', { insee_code: inseeCode })
  if (error) throw error
  return data.map((row) => recipientRowSchema.parse(row).recipient)
}

const reminderRowSchema = z.object({ id: z.string(), transmitted_at: z.string() })

export interface ReportReminder {
  id: string
  remindedAt: string
}

/** A report's reminders, oldest first, for the "Relancé" steps of its public
 * timeline (spec §6.3). Dates only: the recipient stays on the staff-only
 * batch. */
export async function fetchReportReminders(reportId: string): Promise<ReportReminder[]> {
  const { data, error } = await supabase
    .from('report_transmissions')
    .select('id, transmitted_at')
    .eq('report_id', reportId)
    .eq('is_reminder', true)
    .order('transmitted_at', { ascending: true })
  if (error) throw error
  return data.map((row) => {
    const parsed = reminderRowSchema.parse(row)
    return { id: parsed.id, remindedAt: parsed.transmitted_at }
  })
}
