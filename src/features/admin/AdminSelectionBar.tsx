import type { RefObject } from 'react'
import { fr } from '../../i18n/fr'

/** The action bar of the admin selection (spec §6.6), shown as soon as one
 * report is selected: how many, and what can be done with them. Sticks to
 * the bottom of the screen so it stays in reach while scrolling the table. */
export function AdminSelectionBar({
  count,
  canChangeStatus,
  canTransmit,
  isExporting,
  exportError,
  unresolvedAddressCount,
  changeStatusButtonRef,
  transmitButtonRef,
  onChangeStatus,
  onTransmit,
  onExport,
  onClear,
}: {
  count: number
  canChangeStatus: boolean
  canTransmit: boolean
  isExporting: boolean
  exportError: boolean
  /** Reports of the last export whose address could not be found. */
  unresolvedAddressCount: number
  changeStatusButtonRef: RefObject<HTMLButtonElement | null>
  transmitButtonRef: RefObject<HTMLButtonElement | null>
  onChangeStatus: () => void
  onTransmit: () => void
  onExport: () => void
  onClear: () => void
}) {
  return (
    <section
      aria-label={fr.admin.selection.barLabel}
      className="sticky bottom-0 z-10 -mx-4 flex flex-col gap-2 border-t border-neutral-200 bg-white px-4 py-3 shadow-[0_-2px_6px_rgba(0,0,0,0.06)] md:mx-0 md:rounded-md md:border"
    >
      <div className="flex flex-wrap items-center gap-2">
        <p className="mr-auto text-sm font-medium text-neutral-900" aria-live="polite">
          {fr.admin.selection.count(count)}
        </p>
        {canChangeStatus && (
          <button
            ref={changeStatusButtonRef}
            type="button"
            onClick={onChangeStatus}
            className="rounded-md bg-teal-700 px-3 py-2 text-sm font-medium text-white hover:bg-teal-800"
          >
            {fr.admin.selection.changeStatus}
          </button>
        )}
        {canTransmit && (
          <button
            ref={transmitButtonRef}
            type="button"
            onClick={onTransmit}
            className="rounded-md bg-teal-700 px-3 py-2 text-sm font-medium text-white hover:bg-teal-800"
          >
            {fr.admin.selection.transmit}
          </button>
        )}
        <button
          type="button"
          onClick={onExport}
          disabled={isExporting}
          aria-busy={isExporting}
          className="rounded-md border border-neutral-300 px-3 py-2 text-sm font-medium text-neutral-700 hover:bg-neutral-50 disabled:opacity-60"
        >
          {isExporting ? fr.admin.selection.exporting : fr.admin.selection.export}
        </button>
        <button
          type="button"
          onClick={onClear}
          className="rounded-md px-3 py-2 text-sm font-medium text-neutral-600 hover:bg-neutral-50"
        >
          {fr.admin.selection.clear}
        </button>
      </div>
      {exportError && (
        <p role="alert" className="text-sm text-red-700">
          {fr.admin.selection.exportError}
        </p>
      )}
      {unresolvedAddressCount > 0 && (
        <p role="status" className="text-sm text-amber-800">
          {fr.admin.transmissionCsv.missingAddresses(unresolvedAddressCount)}
        </p>
      )}
    </section>
  )
}
