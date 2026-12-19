import { describe, expect, it } from 'vitest'
import { fr } from './fr'

describe('fr.map.totalKlashes', () => {
  it('handles zero, singular and plural', () => {
    expect(fr.map.totalKlashes(0)).toBe('Aucun klash signalé')
    expect(fr.map.totalKlashes(1)).toBe('1 klash signalé')
    expect(fr.map.totalKlashes(42)).toBe('42 klashs signalés')
  })

  it('groups thousands the French way', () => {
    // Intl uses a narrow no-break space (U+202F) as the French group separator.
    expect(fr.map.totalKlashes(1234)).toBe('1\u202f234 klashs signalés')
    expect(fr.map.totalKlashesShort(1234)).toBe('1\u202f234 klashs')
  })

  it('has a short form for narrow screens', () => {
    expect(fr.map.totalKlashesShort(0)).toBe('0 klash')
    expect(fr.map.totalKlashesShort(1)).toBe('1 klash')
    expect(fr.map.totalKlashesShort(7)).toBe('7 klashs')
  })
})
