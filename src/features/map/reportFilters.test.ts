import { describe, expect, it } from 'vitest'
import { applyFilters, defaultFilters, isDefaultFilters, type ReportFilters } from './reportFilters'
import type { Report } from '../../types/report'

function makeReport(overrides: Partial<Report> = {}): Report {
  return {
    id: 'k1',
    number: 1,
    authorId: 'a1',
    lat: 43.49,
    lng: -1.47,
    category: 'category_1',
    categoryOther: null,
    importance: 'medium',
    status: 'new',
    title: 'Test report',
    description: null,
    proposedSolution: null,
    duplicateOf: null,
    duplicateOfNumber: null,
    confirmationsCount: 0,
    commentsCount: 0,
    createdAt: '2026-06-01T00:00:00.000Z',
    updatedAt: '2026-06-01T00:00:00.000Z',
    resolvedAt: null,
    inseeCode: null,
    communeName: null,
    authorDisplayName: null,
    authorOrganization: null,
    authorRole: 'user',
    ...overrides,
  }
}

describe('applyFilters', () => {
  it('keeps every report under the default filters', () => {
    const reports = [makeReport({ status: 'new' }), makeReport({ id: 'k2', status: 'resolved' })]
    expect(applyFilters(reports, defaultFilters)).toHaveLength(2)
  })

  it('filters by category', () => {
    const reports = [
      makeReport({ id: 'k1', category: 'category_1' }),
      makeReport({ id: 'k2', category: 'category_2' }),
    ]
    const filters: ReportFilters = { ...defaultFilters, categories: ['category_1'] }
    expect(applyFilters(reports, filters).map((k) => k.id)).toEqual(['k1'])
  })

  it('filters by importance', () => {
    const reports = [
      makeReport({ id: 'k1', importance: 'low' }),
      makeReport({ id: 'k2', importance: 'high' }),
    ]
    const filters: ReportFilters = { ...defaultFilters, importances: ['high'] }
    expect(applyFilters(reports, filters).map((k) => k.id)).toEqual(['k2'])
  })

  it('filters by status', () => {
    const reports = [
      makeReport({ id: 'k1', status: 'new' }),
      makeReport({ id: 'k2', status: 'resolved' }),
    ]
    const filters: ReportFilters = { ...defaultFilters, statuses: ['new'] }
    expect(applyFilters(reports, filters).map((k) => k.id)).toEqual(['k1'])
  })

  it('filters by period, as a window rolling back from now', () => {
    const reports = [
      makeReport({ id: 'k1', createdAt: '2026-05-20T00:00:00.000Z' }),
      makeReport({ id: 'k2', createdAt: '2026-06-01T00:00:00.000Z' }),
    ]
    const filters: ReportFilters = { ...defaultFilters, period: '7d' }
    const now = new Date('2026-06-05T12:00:00.000Z')
    expect(applyFilters(reports, filters, now).map((k) => k.id)).toEqual(['k2'])
    // The same filters a month later: the window has moved on past both.
    const later = new Date('2026-07-05T12:00:00.000Z')
    expect(applyFilters(reports, filters, later)).toEqual([])
  })

  it('treats several values in one dimension as "any of"', () => {
    const reports = [
      makeReport({ id: 'k1', category: 'category_1' }),
      makeReport({ id: 'k2', category: 'category_2' }),
      makeReport({ id: 'k3', category: 'category_3' }),
    ]
    const filters: ReportFilters = { ...defaultFilters, categories: ['category_1', 'category_3'] }
    expect(applyFilters(reports, filters).map((k) => k.id)).toEqual(['k1', 'k3'])
  })

  it('cumulates multiple active filters', () => {
    const reports = [
      makeReport({ id: 'k1', category: 'category_1', importance: 'high' }),
      makeReport({ id: 'k2', category: 'category_1', importance: 'low' }),
      makeReport({ id: 'k3', category: 'category_2', importance: 'high' }),
    ]
    const filters: ReportFilters = {
      ...defaultFilters,
      categories: ['category_1'],
      importances: ['high'],
    }
    expect(applyFilters(reports, filters).map((k) => k.id)).toEqual(['k1'])
  })

  it('returns an empty array when nothing matches', () => {
    const reports = [makeReport({ category: 'category_1' })]
    const filters: ReportFilters = { ...defaultFilters, categories: ['category_2'] }
    expect(applyFilters(reports, filters)).toEqual([])
  })
})

describe('isDefaultFilters', () => {
  it('is true for the default filters object', () => {
    expect(isDefaultFilters(defaultFilters)).toBe(true)
  })

  it('is true for an equivalent filters object built independently', () => {
    const filters: ReportFilters = { categories: [], importances: [], statuses: [], period: null }
    expect(isDefaultFilters(filters)).toBe(true)
  })

  it('is false once any dimension narrows', () => {
    expect(isDefaultFilters({ ...defaultFilters, categories: ['category_1'] })).toBe(false)
    expect(isDefaultFilters({ ...defaultFilters, importances: ['high'] })).toBe(false)
    expect(isDefaultFilters({ ...defaultFilters, statuses: ['new'] })).toBe(false)
    expect(isDefaultFilters({ ...defaultFilters, period: '30d' })).toBe(false)
  })
})
