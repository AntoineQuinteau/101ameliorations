import { describe, expect, it } from 'vitest'
import { toCsv } from './csv'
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

describe('toCsv', () => {
  it('starts with a UTF-8 BOM so Excel detects the encoding', () => {
    const csv = toCsv([])
    expect(csv.charCodeAt(0)).toBe(0xfeff)
  })

  it('writes a French header even with no rows', () => {
    const csv = toCsv([])
    expect(csv.slice(1)).toBe(
      'Référence;Identifiant;Latitude;Longitude;Code INSEE;Commune;SIREN intercommunalité;Intercommunalité;Catégorie;Importance;Statut;Titre;Description;Doublon de;Doublon de (référence);Confirmations;Commentaires;Créé le;Modifié le;Résolu le',
    )
  })

  it('writes category, importance and status as their French labels', () => {
    const [, dataLine] = toCsv([
      makeReport({ category: 'category_2', importance: 'high', status: 'in_progress' }),
    ]).split('\r\n')
    expect(dataLine.split(';').slice(8, 11)).toEqual([
      'Obstacle sur la piste',
      'Élevée',
      'En cours de traitement',
    ])
  })

  it('writes the reporter\'s own precision for the "Autre" category', () => {
    const [, dataLine] = toCsv([
      makeReport({ category: 'category_7', categoryOther: 'Racines' }),
    ]).split('\r\n')
    expect(dataLine.split(';')[8]).toBe('Racines')
  })

  it('writes dates as numeric French dates in Paris time', () => {
    const [, dataLine] = toCsv([
      makeReport({
        createdAt: '2026-09-01T10:00:00Z',
        updatedAt: '2026-12-31T23:30:00Z',
        resolvedAt: null,
      }),
    ]).split('\r\n')
    expect(dataLine.split(';').slice(17)).toEqual(['01/09/2026 12:00', '01/01/2027 00:30', ''])
  })

  it('writes a plain value unquoted', () => {
    const csv = toCsv([makeReport({ title: 'Nid-de-poule' })])
    expect(csv).toContain('Nid-de-poule')
    expect(csv).not.toContain('"Nid-de-poule"')
  })

  it('quotes a field containing a semicolon', () => {
    const csv = toCsv([makeReport({ title: 'Trou ; dangereux' })])
    expect(csv).toContain('"Trou ; dangereux"')
  })

  it('leaves a field containing a comma unquoted', () => {
    const csv = toCsv([makeReport({ title: 'Trou, dangereux' })])
    expect(csv).toContain(';Trou, dangereux;')
  })

  it('doubles an embedded quote and wraps the field in quotes', () => {
    const csv = toCsv([makeReport({ description: 'Il a dit "attention"' })])
    expect(csv).toContain('"Il a dit ""attention"""')
  })

  it('quotes a field containing a line break', () => {
    const csv = toCsv([makeReport({ description: 'Ligne 1\nLigne 2' })])
    expect(csv).toContain('"Ligne 1\nLigne 2"')
  })

  it('renders null as an empty field', () => {
    const csv = toCsv([makeReport({ description: null })])
    const [, dataLine] = csv.split('\r\n')
    expect(dataLine.split(';')[12]).toBe('')
  })

  it('writes the administrative area right after the coordinates', () => {
    const [, dataLine] = toCsv([makeReport()]).split('\r\n')
    expect(dataLine.split(';').slice(2, 8)).toEqual([
      '43,49',
      '-1,47',
      '64102',
      'Bayonne',
      '200067106',
      'CA du Pays Basque',
    ])
  })

  it('keeps a leading zero in the INSEE code (an Ardèche or Ain commune)', () => {
    const [, dataLine] = toCsv([makeReport({ inseeCode: '01001' })]).split('\r\n')
    expect(dataLine.split(';')[4]).toBe('01001')
  })

  it('renders a report outside every commune with empty area fields', () => {
    const [, dataLine] = toCsv([
      makeReport({ inseeCode: null, communeName: null, epciSiren: null, epciName: null }),
    ]).split('\r\n')
    expect(dataLine.split(';').slice(4, 8)).toEqual(['', '', '', ''])
  })

  it('writes the reference first and the original reference after "Doublon de"', () => {
    const [header, dataLine] = toCsv([
      makeReport({ duplicateOf: 'k0', duplicateOfRef: 'S12' }),
    ]).split('\r\n')
    const fields = dataLine.split(';')
    expect(fields[0]).toBe('S45783')
    const columns = header.slice(1).split(';')
    expect(fields[columns.indexOf('Doublon de')]).toBe('k0')
    expect(fields[columns.indexOf('Doublon de (référence)')]).toBe('S12')
  })

  it('separates rows with CRLF', () => {
    const csv = toCsv([makeReport({ id: 'a' }), makeReport({ id: 'b' })])
    expect(csv.split('\r\n')).toHaveLength(3) // header + 2 rows
  })
})
