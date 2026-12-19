import { describe, expect, it } from 'vitest'
import {
  formatReportRef,
  parseReportPathSegment,
  parseReportRefSearch,
  reportPath,
} from './reportRef'

describe('formatReportRef / reportPath', () => {
  it('prefixes the number with S for display and s for the URL', () => {
    expect(formatReportRef(45783)).toBe('S45783')
    expect(reportPath(45783)).toBe('/s45783')
  })
})

describe('parseReportPathSegment', () => {
  it('reads the canonical lowercase segment', () => {
    expect(parseReportPathSegment('s45783')).toEqual({ number: 45783, canonical: true })
  })

  it('flags the uppercase and zero-padded spellings as non-canonical', () => {
    expect(parseReportPathSegment('S45783')).toEqual({ number: 45783, canonical: false })
    expect(parseReportPathSegment('s045783')).toEqual({ number: 45783, canonical: false })
  })

  it('rejects anything that is not s followed by digits', () => {
    for (const segment of ['s', 'sx1', 's12a', '45783', 'settings', 's-1', 's1.5']) {
      expect(parseReportPathSegment(segment)).toBeNull()
    }
  })

  it('rejects numbers too long to be represented exactly', () => {
    expect(parseReportPathSegment(`s${'9'.repeat(16)}`)).toBeNull()
  })
})

describe('parseReportRefSearch', () => {
  it('accepts the reference with or without its prefix, in either case', () => {
    expect(parseReportRefSearch('S45783')).toBe(45783)
    expect(parseReportRefSearch('s45783')).toBe(45783)
    expect(parseReportRefSearch(' 45783 ')).toBe(45783)
  })

  it('returns null for any other search text', () => {
    for (const text of ['', 'piste', 'S 45783', 'S45783 piste', 'SS1']) {
      expect(parseReportRefSearch(text)).toBeNull()
    }
  })
})
