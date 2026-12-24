import type { ReactNode } from 'react'

// Use inputClass on <input> and <textarea>.
export const inputClass =
  'w-full h-11 rounded-md border border-bdr-strong bg-surface px-3.5 text-body text-txt placeholder:text-muted/70 ' +
  'transition-colors focus:outline-none focus:border-txt/50 focus:ring-2 focus:ring-txt/15 disabled:opacity-60'

export function Field({ label, htmlFor, hint, children }: { label: string; htmlFor: string; hint?: ReactNode; children: ReactNode }) {
  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between gap-3">
        <label htmlFor={htmlFor} className="text-small font-medium text-txt">{label}</label>
        {hint}
      </div>
      {children}
    </div>
  )
}
