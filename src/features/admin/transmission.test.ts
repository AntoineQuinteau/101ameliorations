import { describe, expect, it } from 'vitest'
import type { TransmissionDates } from '../../api/transmissions'
import type { Report } from '../../types/report'
import { planTransmission, sharedCommune } from './transmission'

function report(id: string, status: Report['status'], inseeCode = '64024'): Report {
  return {
    id,
    number: 1,
    authorId: 'u1',
    lat: 43.49,
    lng: -1.47,
    category: 'category_1',
    categoryOther: null,
    importance: 'medium',
    status,
    title: id,
    description: null,
    proposedSolution: null,
    duplicateOf: null,
    duplicateOfNumber: null,
    confirmationsCount: 0,
    commentsCount: 0,
    createdAt: '2026-09-01T10:00:00Z',
    updatedAt: '2026-09-01T10:00:00Z',
    resolvedAt: null,
    inseeCode,
    communeName: 'Anglet',
    authorDisplayName: null,
    authorOrganization: null,
    authorRole: 'user',
  }
}

const now = new Date('2026-12-30T12:00:00Z')

function dates(entries: Record<string, string | null>): Map<string, TransmissionDates> {
  return new Map(
    Object.entries(entries).map(([id, last]) => [
      id,
      { firstTransmittedAt: last, lastTransmittedAt: last },
    ]),
  )
}

describe('planTransmission', () => {
  it('transmits new reports and reminds those transmitted 30 days ago or more', () => {
    const plan = planTransmission(
      [report('a', 'new'), report('b', 'transmitted'), report('c', 'transmitted')],
      dates({ b: '2026-11-30T12:00:00Z', c: '2026-12-01T12:00:00Z' }),
      now,
    )
    expect(plan.toTransmit.map((r) => r.id)).toEqual(['a'])
    expect(plan.reminders.map((r) => r.id)).toEqual(['b'])
    expect(plan.excluded.map(({ report, reason }) => [report.id, reason])).toEqual([
      ['c', 'tooRecent'],
    ])
  })

  it('leaves out every other status', () => {
    const plan = planTransmission(
      [report('a', 'acknowledged'), report('b', 'rejected')],
      dates({}),
      now,
    )
    expect(plan.toTransmit).toEqual([])
    expect(plan.excluded.map(({ reason }) => reason)).toEqual(['status', 'status'])
  })

  it('may remind a transmitted report with no logged transmission, as the database does', () => {
    const plan = planTransmission([report('a', 'transmitted')], dates({ a: null }), now)
    expect(plan.reminders.map((r) => r.id)).toEqual(['a'])
  })

  it('"new only" leaves the transmitted reports out', () => {
    const plan = planTransmission(
      [report('a', 'new'), report('b', 'transmitted')],
      dates({ b: '2026-01-01T00:00:00Z' }),
      now,
      false,
    )
    expect(plan.toTransmit.map((r) => r.id)).toEqual(['a'])
    expect(plan.reminders).toEqual([])
    expect(plan.excluded.map(({ report }) => report.id)).toEqual(['b'])
  })
})

describe('sharedCommune', () => {
  it('is the commune every report is in', () => {
    expect(sharedCommune([report('a', 'new'), report('b', 'new')])).toEqual({
      inseeCode: '64024',
      name: 'Anglet',
    })
  })

  it('is null across communes, or without one', () => {
    expect(sharedCommune([report('a', 'new'), report('b', 'new', '64102')])).toBeNull()
    expect(sharedCommune([{ inseeCode: null, communeName: null }])).toBeNull()
    expect(sharedCommune([])).toBeNull()
  })
})
