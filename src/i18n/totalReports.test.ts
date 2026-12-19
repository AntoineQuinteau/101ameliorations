import { describe, expect, it } from 'vitest'
import { fr } from './fr'

describe('fr.map total reports counter', () => {
  it('shows the exact figure below 1 000', () => {
    expect(fr.map.totalReportsCount(0)).toBe('0')
    expect(fr.map.totalReportsCount(56)).toBe('56')
    expect(fr.map.totalReportsCount(999)).toBe('999')
  })

  it('compacts from 1 000 on, with the unit glued to the number', () => {
    expect(fr.map.totalReportsCount(1000)).toBe('1k')
    expect(fr.map.totalReportsCount(1734)).toBe('1,7k')
    expect(fr.map.totalReportsCount(12345)).toBe('12k')
  })

  it('agrees the label with the figure', () => {
    expect(fr.map.totalReportsLabel(0)).toBe('signalement !')
    expect(fr.map.totalReportsLabel(1)).toBe('signalement !')
    expect(fr.map.totalReportsLabel(2)).toBe('signalements !')
  })

  it('gives screen readers the exact count', () => {
    expect(fr.map.totalReportsExact(1)).toBe('1 signalement au total')
    expect(fr.map.totalReportsExact(1734)).toBe('1\u202f734 signalements au total')
  })
})
