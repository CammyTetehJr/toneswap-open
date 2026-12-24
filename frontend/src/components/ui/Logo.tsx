// The mark on a 32-unit grid: a struck line over its replacement and a cursor.
// Tile in the text colour, strokes in the page colour, so it works on both themes.
export default function Logo({ className = '', markOnly = false }: { className?: string; markOnly?: boolean }) {
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <svg aria-hidden width="24" height="24" viewBox="0 0 32 32" className="flex-none">
        <path d="M16 0C24.6 0 28.4 0 30.2 1.8C32 3.6 32 7.4 32 16C32 24.6 32 28.4 30.2 30.2C28.4 32 24.6 32 16 32C7.4 32 3.6 32 1.8 30.2C0 28.4 0 24.6 0 16C0 7.4 0 3.6 1.8 1.8C3.6 0 7.4 0 16 0Z" className="fill-txt" />
        <rect x="6" y="8" width="20" height="6" rx="1.5" className="fill-bg" opacity="0.2" />
        <rect x="6" y="10" width="20" height="2" className="fill-redline" />
        <rect x="6" y="18" width="12" height="6" rx="1.5" className="fill-bg" />
        <rect x="20" y="16" width="2" height="10" rx="1" className="fill-bg" />
      </svg>
      {!markOnly && <span className="text-title font-semibold text-txt">ToneSwap</span>}
    </span>
  )
}
