// Set by prerender.mjs. A prerendered snapshot must be a component's first
// frame, the same frame the client renders first, or a refresh shows it
// jumping back.
export function isPrerendering(): boolean {
  return typeof window !== 'undefined' && (window as Window & { __TS_PRERENDER__?: boolean }).__TS_PRERENDER__ === true
}

export function prefersReducedMotion(): boolean {
  try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches } catch { return false }
}
