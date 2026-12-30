import { describe, expect, it } from 'vitest'
import type { TransmissionCsvExtras } from '../../api/batch'
import type { Report } from '../../types/report'
import { toTransmissionCsv, transmissionCsvFileName } from './transmissionCsv'

function makeReport(overrides: Partial<Report> = {}): Report {
  return {
    id: 'k1',
    number: 45783,
    authorId: 'u1',
    lat: 43.49,
    lng: -1.47,
    category: 'category_1',
    categoryOther: null,
    importance: 'high',
    status: 'new',
    title: 'Nid-de-poule',
    description: null,
    proposedSolution: null,
    duplicateOf: null,
    duplicateOfNumber: null,
    confirmationsCount: 3,
    commentsCount: 0,
    createdAt: '2026-09-01T10:00:00Z',
    updatedAt: '2026-09-01T10:00:00Z',
    resolvedAt: null,
    inseeCode: null,
    communeName: 'Anglet',
    authorDisplayName: 'Camille',
    authorOrganization: null,
    authorRole: 'user',
    ...overrides,
  }
}

const noExtras: TransmissionCsvExtras = {
  photosCount: 0,
  firstTransmittedAt: null,
  lastTransmittedAt: null,
}

function lines(csv: string): string[] {
  return csv.slice(1).split('\r\n')
}

describe('toTransmissionCsv', () => {
  it('starts with a UTF-8 BOM so Excel detects the encoding', () => {
    expect(toTransmissionCsv([], 'https://101ameliorations.org').charCodeAt(0)).toBe(0xfeff)
  })

  it('writes the French headers in the spec order', () => {
    expect(lines(toTransmissionCsv([], 'https://101ameliorations.org'))[0]).toBe(
      'Référence;Lien fiche;Latitude;Longitude;Adresse;Commune;Catégorie;Importance;Statut;Titre;Description;Créé le;Première transmission;Dernière transmission;Solution proposée;Confirmations;Photos',
    )
  })

  it('writes one line per report, with labels, a link to its page and a decimal comma', () => {
    const csv = toTransmissionCsv(
      [
        {
          report: makeReport({ description: 'Grand trou', proposedSolution: 'Reboucher' }),
          extras: {
            photosCount: 2,
            firstTransmittedAt: '2026-10-03T08:00:00Z',
            lastTransmittedAt: '2026-12-19T09:30:00Z',
          },
          address: '7 Avenue Jean Rostand',
        },
      ],
      'https://101ameliorations.org',
    )
    expect(lines(csv)[1]).toBe(
      'S45783;https://101ameliorations.org/s45783;43,49;-1,47;7 Avenue Jean Rostand;Anglet;Trou / bosse ou chaussée abîmée;Élevée;Nouveau;Nid-de-poule;Grand trou;01/09/2026 12:00;03/10/2026 10:00;19/12/2026 10:30;Reboucher;3;2',
    )
  })

  it('leaves empty cells for what a report does not have', () => {
    const csv = toTransmissionCsv(
      [{ report: makeReport({ communeName: null }), extras: noExtras, address: null }],
      'https://x.test',
    )
    expect(lines(csv)[1]).toBe(
      'S45783;https://x.test/s45783;43,49;-1,47;;;Trou / bosse ou chaussée abîmée;Élevée;Nouveau;Nid-de-poule;;01/09/2026 12:00;;;;3;0',
    )
  })

  it('leaves the address empty when there is no French address near the point', () => {
    const csv = toTransmissionCsv(
      [{ report: makeReport(), extras: noExtras, address: '' }],
      'https://x.test',
    )
    expect(lines(csv)[1]).toContain(';-1,47;;Anglet;')
  })

  it('shows the precision of an "Autre" category', () => {
    const csv = toTransmissionCsv(
      [
        {
          report: makeReport({ category: 'category_7', categoryOther: 'Branche basse' }),
          extras: noExtras,
          address: null,
        },
      ],
      'https://x.test',
    )
    expect(lines(csv)[1]).toContain(';Branche basse;')
  })

  it('carries no author data', () => {
    const csv = toTransmissionCsv(
      [{ report: makeReport(), extras: noExtras, address: null }],
      'https://x.test',
    )
    expect(csv).not.toContain('Camille')
    expect(csv).not.toContain('u1')
  })

  it('quotes a field holding the separator, a quote or a line break', () => {
    const csv = toTransmissionCsv(
      [
        {
          report: makeReport({ description: 'Trou; "profond"\nà droite' }),
          extras: noExtras,
          address: null,
        },
      ],
      'https://x.test',
    )
    expect(csv).toContain(';"Trou; ""profond""\nà droite";')
  })
})

describe('transmissionCsvFileName', () => {
  const date = new Date('2026-12-19T15:00:00Z')

  it('names the file after the commune the reports share', () => {
    expect(transmissionCsvFileName([makeReport({ communeName: 'Saint-Jean-de-Luz' })], date)).toBe(
      '101ameliorations-saint-jean-de-luz-2026-12-19.csv',
    )
  })

  it('drops accents and other characters from the commune', () => {
    expect(
      transmissionCsvFileName([makeReport({ communeName: 'Ascain / Sare (Ézpeleta)' })], date),
    ).toBe('101ameliorations-ascain-sare-ezpeleta-2026-12-19.csv')
  })

  it('falls back to a generic name for several communes', () => {
    expect(
      transmissionCsvFileName(
        [makeReport({ communeName: 'Anglet' }), makeReport({ communeName: 'Biarritz' })],
        date,
      ),
    ).toBe('101ameliorations-selection-2026-12-19.csv')
  })

  it('falls back to a generic name for reports outside any known commune', () => {
    expect(transmissionCsvFileName([makeReport({ communeName: null })], date)).toBe(
      '101ameliorations-selection-2026-12-19.csv',
    )
  })
})
