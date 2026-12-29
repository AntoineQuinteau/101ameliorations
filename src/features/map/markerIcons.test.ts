import { describe, expect, it } from 'vitest'
import { getMarkerVariant } from './markerIcons'

describe('getMarkerVariant', () => {
  it('colors an active report by importance', () => {
    expect(getMarkerVariant('low', 'new').color).toBe('#16a34a')
    expect(getMarkerVariant('medium', 'new').color).toBe('#d97706')
    expect(getMarkerVariant('high', 'new').color).toBe('#dc2626')
  })

  it('gives active reports full opacity', () => {
    expect(getMarkerVariant('high', 'in_progress').opacity).toBe(1)
  })

  it('mutes a validated report like a resolved one', () => {
    expect(getMarkerVariant('high', 'validated')).toEqual(getMarkerVariant('high', 'resolved'))
  })

  it('mutes a resolved report regardless of importance', () => {
    const low = getMarkerVariant('low', 'resolved')
    const high = getMarkerVariant('high', 'resolved')
    expect(low.color).toBe(high.color)
    expect(low.opacity).toBeLessThan(1)
  })
})
