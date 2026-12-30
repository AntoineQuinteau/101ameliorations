import { useEffect, useRef } from 'react'

/** A checkbox of the admin selection (spec §6.6), with the "some selected"
 * state a page checkbox needs: `indeterminate` is a DOM property, not an
 * attribute, so it is set through a ref. Padded so that a finger hits it. */
export function SelectionCheckbox({
  checked,
  indeterminate = false,
  label,
  onChange,
}: {
  checked: boolean
  indeterminate?: boolean
  label: string
  onChange: () => void
}) {
  const ref = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (ref.current) ref.current.indeterminate = indeterminate
  }, [indeterminate])

  return (
    <input
      ref={ref}
      type="checkbox"
      checked={checked}
      onChange={onChange}
      aria-label={label}
      className="size-4 shrink-0 cursor-pointer accent-teal-700 pointer-coarse:size-5"
    />
  )
}
