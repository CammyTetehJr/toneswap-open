// Helpers for the app shell and workspace, kept out of components so they can
// be tested without a DOM.

// The signed-in app's pages: they get the sidebar, not the site's navbar.
export const APP_PATHS = ['/dashboard', '/history', '/voice', '/settings']

/** A short label for a message: its first line that is not a greeting. */
export function messageLabel(text: string): string {
  const lines = text.split('\n').map(l => l.trim()).filter(Boolean)
  const body = lines.find(l => !/^(hi|hey|hello|dear|good (morning|afternoon|evening))\b[^.!?]{0,40}[,!]?$/i.test(l)) ?? lines[0] ?? ''
  return body.length > 48 ? body.slice(0, 46).trimEnd() + '…' : body || 'Untitled message'
}

/** The API sends UTC times without a zone; read them as UTC, not local time. */
export function parseUtc(iso: string): number {
  return new Date(/[zZ]|[+-]\d\d:?\d\d$/.test(iso) ? iso : iso + 'Z').getTime()
}

/** The message's title: who it is to, from the greeting, when it has one. */
export function messageTitle(text: string): string {
  const name = text.match(/^\s*(?:[Hh]i|[Hh]ey|[Hh]ello|[Dd]ear)\s+(\p{Lu}[\p{L}'-]+)/u)?.[1]
  return name ? `Message to ${name}` : 'New message'
}
