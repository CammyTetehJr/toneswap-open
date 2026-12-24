import type { ReactNode } from 'react'

// Tracked changes. Uses <del>/<ins> so screen readers announce them.
export type RedlinePart = string | { del: string } | { ins: string }

export default function Redline({ parts, className = '', trailing }: { parts: RedlinePart[]; className?: string; trailing?: ReactNode }): ReactNode {
  return (
    <p className={className}>
      {parts.map((p, i) => {
        if (typeof p === 'string') return <span key={i}>{p}</span>
        if ('del' in p) {
          return (
            <del key={i} className="text-muted line-through decoration-redline decoration-[1.5px]">
              {p.del}
            </del>
          )
        }
        return (
          <ins key={i} className="no-underline text-txt bg-[linear-gradient(transparent_calc(100%-1px),rgb(var(--color-text)/0.2)_0)]">
            {p.ins}
          </ins>
        )
      })}
      {trailing}
    </p>
  )
}
