import { REPORT_OVERLAY_STATE } from '../report/reportOverlay'
import { isUpdateReloadPoint } from './updateReload'

describe('isUpdateReloadPoint', () => {
  it('reloads when the page changes', () => {
    expect(
      isUpdateReloadPoint({ pathname: '/', state: null }, { pathname: '/new', state: null }),
    ).toBe(true)
    expect(
      isUpdateReloadPoint({ pathname: '/new', state: null }, { pathname: '/', state: null }),
    ).toBe(true)
    expect(
      isUpdateReloadPoint({ pathname: '/', state: null }, { pathname: '/s42', state: null }),
    ).toBe(true)
  })

  it('does not reload while staying on the same page', () => {
    expect(
      isUpdateReloadPoint({ pathname: '/', state: null }, { pathname: '/', state: null }),
    ).toBe(false)
  })

  it('does not reload when the report modal opens or closes over the map', () => {
    expect(
      isUpdateReloadPoint(
        { pathname: '/', state: null },
        { pathname: '/s42', state: REPORT_OVERLAY_STATE },
      ),
    ).toBe(false)
    expect(
      isUpdateReloadPoint(
        { pathname: '/s42', state: REPORT_OVERLAY_STATE },
        { pathname: '/', state: null },
      ),
    ).toBe(false)
    expect(
      isUpdateReloadPoint(
        { pathname: '/s42', state: REPORT_OVERLAY_STATE },
        { pathname: '/s7', state: REPORT_OVERLAY_STATE },
      ),
    ).toBe(false)
  })
})
