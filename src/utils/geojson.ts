import type { ExportReport } from '../types/report'

export interface ReportGeoJsonFeature {
  type: 'Feature'
  geometry: { type: 'Point'; coordinates: [number, number] }
  properties: Omit<ExportReport, 'lat' | 'lng'>
}

export interface ReportGeoJsonFeatureCollection {
  type: 'FeatureCollection'
  features: ReportGeoJsonFeature[]
}

/** Builds a GeoJSON FeatureCollection from export rows (spec §6.7).
 * GeoJSON coordinates are always `[longitude, latitude]` — the reverse of
 * this app's own `lat`/`lng` naming, and of `reports_public`'s column
 * order — so this is the one place that ordering needs to be gotten right
 * explicitly. */
export function toGeoJson(rows: ExportReport[]): ReportGeoJsonFeatureCollection {
  return {
    type: 'FeatureCollection',
    features: rows.map(({ lat, lng, ...properties }) => ({
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [lng, lat] },
      properties,
    })),
  }
}
