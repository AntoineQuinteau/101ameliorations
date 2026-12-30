import { describe, expect, it } from 'vitest'
import { batchTargetStatuses, selectionKey, splitByTransition } from './batchSelection'
import type { AdminReportFilters } from '../../api/admin'

const noFilters: AdminReportFilters = {
  status: null,
  category: null,
  inseeCode: null,
  since: null,
  searchText: '',
}

describe('selectionKey', () => {
  it('is the same for the same filters and sort', () => {
    expect(selectionKey(noFilters, { sort: 'created', direction: 'desc' })).toBe(
      selectionKey({ ...noFilters }, { sort: 'created', direction: 'desc' }),
    )
  })

  it('changes with a filter', () => {
    expect(selectionKey(noFilters, { sort: 'created', direction: 'desc' })).not.toBe(
      selectionKey({ ...noFilters, inseeCode: '64024' }, { sort: 'created', direction: 'desc' }),
    )
  })

  it('changes with the sort or its direction', () => {
    const base = selectionKey(noFilters, { sort: 'created', direction: 'desc' })
    expect(selectionKey(noFilters, { sort: 'comments', direction: 'desc' })).not.toBe(base)
    expect(selectionKey(noFilters, { sort: 'created', direction: 'asc' })).not.toBe(base)
  })
})

describe('batchTargetStatuses', () => {
  it('offers a moderator the sorting statuses for new reports', () => {
    expect(batchTargetStatuses('moderator', [{ status: 'new' }])).toEqual([
      'transmitted',
      'rejected',
      'duplicate',
    ])
  })

  it('unites the targets of every selected status, in lifecycle order', () => {
    expect(
      batchTargetStatuses('moderator', [{ status: 'resolved' }, { status: 'rejected' }]),
    ).toEqual(['new', 'in_progress', 'validated'])
  })

  it('offers an authority only processing statuses', () => {
    expect(
      batchTargetStatuses('authority', [{ status: 'new' }, { status: 'acknowledged' }]),
    ).toEqual(['acknowledged', 'in_progress'])
  })

  it('offers nothing to a user', () => {
    expect(batchTargetStatuses('user', [{ status: 'new' }])).toEqual([])
  })

  it('offers nothing when no selected status has a way out', () => {
    expect(batchTargetStatuses('authority', [{ status: 'rejected' }])).toEqual([])
  })
})

describe('splitByTransition', () => {
  it('keeps the reports the role may move, and lists the others apart', () => {
    const reports = [
      { id: 'a', status: 'new' as const },
      { id: 'b', status: 'acknowledged' as const },
      { id: 'c', status: 'new' as const },
    ]
    const { eligible, excluded } = splitByTransition('moderator', reports, 'transmitted')
    expect(eligible.map((report) => report.id)).toEqual(['a', 'c'])
    expect(excluded.map((report) => report.id)).toEqual(['b'])
  })

  it('excludes a report already at the target status', () => {
    const { eligible, excluded } = splitByTransition(
      'moderator',
      [{ id: 'a', status: 'transmitted' as const }],
      'transmitted',
    )
    expect(eligible).toEqual([])
    expect(excluded.map((report) => report.id)).toEqual(['a'])
  })
})
