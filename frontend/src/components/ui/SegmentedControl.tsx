import { useRef } from 'react'

export interface SegmentOption<T extends string> {
  value: T
  label: string
  /** Short note shown after the label, e.g. "Save $40". */
  hint?: string
}

// A single choice between two or three options. Arrow keys move the
// selection, as in a native radio group.
export default function SegmentedControl<T extends string>({
  options, value, onChange, label,
}: { options: SegmentOption<T>[]; value: T; onChange: (v: T) => void; label: string }) {
  const refs = useRef<(HTMLButtonElement | null)[]>([])
  const move = (from: number, step: number) => {
    const next = (from + step + options.length) % options.length
    onChange(options[next].value)
    refs.current[next]?.focus()
  }
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex rounded-md border border-bdr bg-surface-hover p-1">
      {options.map((o, i) => {
        const selected = o.value === value
        return (
          <button
            key={o.value}
            ref={el => { refs.current[i] = el }}
            type="button"
            role="radio"
            aria-checked={selected}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(o.value)}
            onKeyDown={e => {
              if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); move(i, 1) }
              if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); move(i, -1) }
            }}
            className={`h-8 px-3 rounded text-small font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-txt/40 ${
              selected ? 'bg-bg text-txt shadow-[0_0_0_1px_rgb(var(--color-border-strong))]' : 'text-muted hover:text-txt'
            }`}
          >
            {o.label}
            {o.hint && <span className={`ml-1.5 font-normal ${selected ? 'text-txt/70' : 'text-muted'}`}>{o.hint}</span>}
          </button>
        )
      })}
    </div>
  )
}
