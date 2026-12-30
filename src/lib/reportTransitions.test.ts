import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { Constants } from '../types/database'
import { allowedNextStatuses, canChangeReportStatus, manualNextStatuses } from './reportTransitions'

describe('canChangeReportStatus', () => {
  it('lets a moderator sort a new report to rejected or duplicate', () => {
    expect(canChangeReportStatus('moderator', 'new', 'rejected')).toBe(true)
    expect(canChangeReportStatus('moderator', 'new', 'duplicate')).toBe(true)
  })

  it('lets a moderator return a sorted report to new', () => {
    expect(canChangeReportStatus('moderator', 'rejected', 'new')).toBe(true)
    expect(canChangeReportStatus('moderator', 'duplicate', 'new')).toBe(true)
  })

  it('does not let a moderator run the processing pipeline', () => {
    expect(canChangeReportStatus('moderator', 'new', 'acknowledged')).toBe(false)
    expect(canChangeReportStatus('moderator', 'acknowledged', 'in_progress')).toBe(false)
    expect(canChangeReportStatus('moderator', 'in_progress', 'resolved')).toBe(false)
    expect(canChangeReportStatus('moderator', 'resolved', 'new')).toBe(false)
  })

  it('lets an authority run the processing pipeline and reopen', () => {
    expect(canChangeReportStatus('authority', 'new', 'acknowledged')).toBe(true)
    expect(canChangeReportStatus('authority', 'acknowledged', 'in_progress')).toBe(true)
    expect(canChangeReportStatus('authority', 'in_progress', 'resolved')).toBe(true)
    expect(canChangeReportStatus('authority', 'resolved', 'in_progress')).toBe(true)
  })

  it('does not let an authority sort', () => {
    expect(canChangeReportStatus('authority', 'new', 'rejected')).toBe(false)
    expect(canChangeReportStatus('authority', 'new', 'duplicate')).toBe(false)
    expect(canChangeReportStatus('authority', 'rejected', 'new')).toBe(false)
  })

  it('does not let an authority skip a step', () => {
    expect(canChangeReportStatus('authority', 'new', 'in_progress')).toBe(false)
    expect(canChangeReportStatus('authority', 'new', 'resolved')).toBe(false)
    expect(canChangeReportStatus('authority', 'acknowledged', 'resolved')).toBe(false)
  })

  it('lets an admin do both a moderator and an authority transition', () => {
    expect(canChangeReportStatus('admin', 'new', 'rejected')).toBe(true)
    expect(canChangeReportStatus('admin', 'new', 'acknowledged')).toBe(true)
  })

  it('never lets a plain user change a status', () => {
    expect(canChangeReportStatus('user', 'new', 'acknowledged')).toBe(false)
    expect(canChangeReportStatus('user', 'new', 'rejected')).toBe(false)
  })

  it('never allows a status to move to itself', () => {
    expect(canChangeReportStatus('admin', 'new', 'new')).toBe(false)
  })
})

describe('allowedNextStatuses', () => {
  it('lets only the association validate, dispute or reopen a resolved report', () => {
    expect(allowedNextStatuses('moderator', 'resolved').sort()).toEqual([
      'in_progress',
      'validated',
    ])
    expect(allowedNextStatuses('moderator', 'validated').sort()).toEqual([
      'in_progress',
      'resolved',
    ])
    expect(allowedNextStatuses('authority', 'resolved')).toEqual(['in_progress'])
    expect(allowedNextStatuses('authority', 'validated')).toEqual([])
  })

  it('lists every arrow out of new for an admin', () => {
    expect(allowedNextStatuses('admin', 'new').sort()).toEqual(
      ['acknowledged', 'duplicate', 'rejected', 'transmitted'].sort(),
    )
  })

  it('lets a moderator transmit a new report, and an authority acknowledge it', () => {
    expect(allowedNextStatuses('moderator', 'new')).toContain('transmitted')
    expect(allowedNextStatuses('authority', 'new')).not.toContain('transmitted')
    expect(allowedNextStatuses('authority', 'transmitted')).toEqual(['acknowledged'])
    expect(allowedNextStatuses('moderator', 'transmitted')).toEqual(['new'])
  })

  it('is empty for a plain user regardless of status', () => {
    expect(allowedNextStatuses('user', 'new')).toEqual([])
    expect(allowedNextStatuses('user', 'resolved')).toEqual([])
  })

  it('is empty when there is no arrow out of a status for that role', () => {
    expect(allowedNextStatuses('moderator', 'acknowledged')).toEqual([])
    expect(allowedNextStatuses('authority', 'duplicate')).toEqual([])
  })
})

// The database function can_change_report_status() is the authority. Its
// exhaustive matrix lives in supabase/tests/status_transitions_matrix_test.sql
// (checked against the real function by `supabase test db`); reading the same
// list here keeps this UI mirror from drifting, with a single copy of it.
describe('UI mirror of can_change_report_status()', () => {
  const sql = readFileSync(
    resolve(__dirname, '../../supabase/tests/status_transitions_matrix_test.sql'),
    'utf8',
  )
  const block = sql.split('-- BEGIN allowed transitions')[1]?.split('-- END allowed transitions')[0]
  const allowed = new Set(
    [...(block ?? '').matchAll(/\('(\w+)',\s*'(\w+)',\s*'(\w+)'\)/g)].map(
      ([, role, from, to]) => `${role}:${from}>${to}`,
    ),
  )

  it('reads the matrix from the database test', () => {
    expect(allowed.size).toBe(29)
  })

  const cases = Constants.public.Enums.user_role.flatMap((role) =>
    Constants.public.Enums.report_status.flatMap((from) =>
      Constants.public.Enums.report_status.map((to) => [role, from, to] as const),
    ),
  )

  it.each(cases)('%s: %s -> %s matches the database', (role, from, to) => {
    expect(canChangeReportStatus(role, from, to)).toBe(allowed.has(`${role}:${from}>${to}`))
  })
})

describe('manualNextStatuses', () => {
  it('never offers transmitted, reached only by a transmission', () => {
    expect(allowedNextStatuses('moderator', 'new')).toContain('transmitted')
    expect(manualNextStatuses('moderator', 'new')).toEqual(['rejected', 'duplicate'])
    expect(manualNextStatuses('admin', 'new')).not.toContain('transmitted')
  })

  it('keeps every other transition', () => {
    expect(manualNextStatuses('authority', 'transmitted')).toEqual(['acknowledged'])
    expect(manualNextStatuses('moderator', 'transmitted')).toEqual(['new'])
  })
})
