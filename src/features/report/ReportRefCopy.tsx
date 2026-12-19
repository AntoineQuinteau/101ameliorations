import { useEffect, useState } from 'react'
import { Check, Copy } from 'lucide-react'
import { fr } from '../../i18n/fr'
import { formatReportRef } from '../../lib/reportRef'

type CopyFeedback = 'copied' | 'error' | null

const FEEDBACK_TIMEOUT_MS = 3_000

/** The report's reference ("S45783", spec §6.3) with a button copying it to the
 * clipboard — the form to quote in an email or look up in the export. */
export function ReportRefCopy({ number }: { number: number }) {
  const ref = formatReportRef(number)
  const [feedback, setFeedback] = useState<CopyFeedback>(null)

  useEffect(() => {
    if (!feedback) return
    const timeout = setTimeout(() => setFeedback(null), FEEDBACK_TIMEOUT_MS)
    return () => clearTimeout(timeout)
  }, [feedback])

  async function copy() {
    try {
      await navigator.clipboard.writeText(ref)
      setFeedback('copied')
    } catch {
      setFeedback('error')
    }
  }

  return (
    <>
      <span className="inline-flex items-center gap-1.5">
        <span className="font-medium text-neutral-900">{ref}</span>
        <button
          type="button"
          onClick={() => void copy()}
          aria-label={fr.detail.ref.copy(ref)}
          title={fr.detail.ref.copy(ref)}
          className="rounded p-1 text-neutral-500 hover:bg-neutral-100 hover:text-neutral-700"
        >
          {feedback === 'copied' ? (
            <Check aria-hidden="true" className="size-4 text-teal-700" />
          ) : (
            <Copy aria-hidden="true" className="size-4" />
          )}
        </button>
      </span>
      {feedback === 'copied' && (
        <span role="status" className="block text-xs text-neutral-500">
          {fr.detail.ref.copied}
        </span>
      )}
      {feedback === 'error' && (
        <span role="alert" className="block text-xs text-red-700">
          {fr.detail.ref.copyError}
        </span>
      )}
    </>
  )
}
