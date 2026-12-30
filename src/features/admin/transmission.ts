import type { TransmissionDates } from '../../api/transmissions'
import type { Report } from '../../types/report'

/** Minimum delay between two transmissions of a report, in days (spec §3).
 * Mirror of transmission_reminder_delay() in the database, which enforces it. */
export const REMINDER_DELAY_DAYS = 30

const DAY_MS = 24 * 60 * 60 * 1000

/** Why a report is left out of a transmission (spec §6.6): its status is
 * neither `new` nor `transmitted`, or its last transmission is too recent
 * for a reminder. */
export type TransmissionExclusion = 'status' | 'tooRecent'

export interface TransmissionPlan {
  /** `new` reports, which will move to `transmitted`. */
  toTransmit: Report[]
  /** `transmitted` reports whose last transmission is old enough. */
  reminders: Report[]
  excluded: Array<{ report: Report; reason: TransmissionExclusion }>
}

/** Sorts reports for a transmission, the way transmit_reports() will check
 * them. Each list keeps the order of `reports`. A `transmitted` report with
 * no logged transmission (none to wait after) may be reminded, as the
 * database allows. `withReminders` false leaves every transmitted report out
 * ("Nouveaux seulement"). */
export function planTransmission(
  reports: readonly Report[],
  dates: ReadonlyMap<string, TransmissionDates>,
  now: Date,
  withReminders = true,
): TransmissionPlan {
  const plan: TransmissionPlan = { toTransmit: [], reminders: [], excluded: [] }
  const threshold = now.getTime() - REMINDER_DELAY_DAYS * DAY_MS
  for (const report of reports) {
    if (report.status === 'new') {
      plan.toTransmit.push(report)
    } else if (report.status === 'transmitted' && withReminders) {
      const last = dates.get(report.id)?.lastTransmittedAt ?? null
      if (last === null || new Date(last).getTime() <= threshold) plan.reminders.push(report)
      else plan.excluded.push({ report, reason: 'tooRecent' })
    } else {
      plan.excluded.push({ report, reason: 'status' })
    }
  }
  return plan
}

/** The one commune every report is in, or null when they span several or
 * one has none: the commune the recipient suggestions are drawn from. */
export function sharedCommune(
  reports: ReadonlyArray<Pick<Report, 'inseeCode' | 'communeName'>>,
): { inseeCode: string; name: string } | null {
  const first = reports[0]
  if (!first?.inseeCode) return null
  if (!reports.every((report) => report.inseeCode === first.inseeCode)) return null
  return { inseeCode: first.inseeCode, name: first.communeName ?? first.inseeCode }
}
