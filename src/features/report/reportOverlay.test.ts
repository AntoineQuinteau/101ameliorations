import { describe, expect, it } from 'vitest'
import { isReportOverlayState, REPORT_OVERLAY_STATE } from './reportOverlay'

describe('isReportOverlayState', () => {
  it('accepts the overlay state', () => {
    expect(isReportOverlayState(REPORT_OVERLAY_STATE)).toBe(true)
  })

  it.each([null, undefined, {}, { reportOverlay: false }, 'reportOverlay'])(
    'rejects %j',
    (state) => {
      expect(isReportOverlayState(state)).toBe(false)
    },
  )
})
