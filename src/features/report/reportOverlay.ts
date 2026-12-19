/** History state set by the desktop marker click so `/s<number>` renders as a modal over
 * the map instead of the full page (spec §6.3). Any other way of reaching it (direct
 * link, new tab, mobile, other pages) has no such state and gets the full page. */
export const REPORT_OVERLAY_STATE = { reportOverlay: true } as const

export function isReportOverlayState(state: unknown): boolean {
  return (
    typeof state === 'object' &&
    state !== null &&
    'reportOverlay' in state &&
    state.reportOverlay === true
  )
}
