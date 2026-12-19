import { describe, expect, it } from 'vitest'
import { CATEGORY_DISPLAY_ORDER, CATEGORY_OTHER } from './report'
import { Constants } from './database'

describe('CATEGORY_DISPLAY_ORDER', () => {
  it('lists every report_category value exactly once', () => {
    expect([...CATEGORY_DISPLAY_ORDER].sort()).toEqual(
      [...Constants.public.Enums.report_category].sort(),
    )
  })

  it('keeps the "Autre" category last', () => {
    expect(CATEGORY_DISPLAY_ORDER.at(-1)).toBe(CATEGORY_OTHER)
  })
})
