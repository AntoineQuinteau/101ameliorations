import { describe, expect, it } from 'vitest'
import { toGeoJson } from './geojson'
import type { ExportReport } from '../types/report'

function makeReport(overrides: Partial<ExportReport> = {}): ExportReport {
  return {
    ref: 'S45783',
    id: 'k1',
    lat: 43.49,
    lng: -1.47,
    inseeCode: '64102',
    communeName: 'Bayonne',
    epciSiren: '200067106',
    epciName: 'CA du Pays Basque',
    category: 'category_1',
    categoryOther: null,
    importance: 'medium',
    status: 'new',
    title: 'Nid-de-poule',
    description: null,
    duplicateOf: null,
    duplicateOfRef: null,
    confirmationsCount: 0,
    commentsCount: 0,
    createdAt: '2026-09-01T10:00:00Z',
    updatedAt: '2026-09-01T10:00:00Z',
    resolvedAt: null,
    ...overrides,
  }
}

describe('toGeoJson', () => {
  it('produces a FeatureCollection', () => {
    const geojson = toGeoJson([])
    expect(geojson.type).toBe('FeatureCollection')
    expect(geojson.features).toEqual([])
  })

  it('orders coordinates as [lng, lat], not [lat, lng]', () => {
    const geojson = toGeoJson([makeReport({ lat: 43.49, lng: -1.47 })])
    expect(geojson.features[0].geometry).toEqual({
      type: 'Point',
      coordinates: [-1.47, 43.49],
    })
  })

  it('carries every non-geometry field into properties', () => {
    const report = makeReport({ title: 'Trou profond', confirmationsCount: 3 })
    const geojson = toGeoJson([report])
    expect(geojson.features[0].properties).toEqual({
      ref: 'S45783',
      id: report.id,
      inseeCode: report.inseeCode,
      communeName: report.communeName,
      epciSiren: report.epciSiren,
      epciName: report.epciName,
      category: report.category,
      categoryOther: report.categoryOther,
      importance: report.importance,
      status: report.status,
      title: 'Trou profond',
      description: report.description,
      duplicateOf: report.duplicateOf,
      duplicateOfRef: report.duplicateOfRef,
      confirmationsCount: 3,
      commentsCount: report.commentsCount,
      createdAt: report.createdAt,
      updatedAt: report.updatedAt,
      resolvedAt: report.resolvedAt,
    })
  })

  it('does not leak lat/lng into properties', () => {
    const geojson = toGeoJson([makeReport()])
    expect(geojson.features[0].properties).not.toHaveProperty('lat')
    expect(geojson.features[0].properties).not.toHaveProperty('lng')
  })

  it('produces one feature per row, in order', () => {
    const geojson = toGeoJson([makeReport({ id: 'a' }), makeReport({ id: 'b' })])
    expect(geojson.features.map((f) => f.properties.id)).toEqual(['a', 'b'])
  })
})
