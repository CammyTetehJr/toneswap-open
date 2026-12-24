// The last data a signed-in page showed, kept per user in localStorage, so a
// reload paints the page as it was and then refreshes it in one update.
// AuthContext clears these on sign-out and on a 401.
const PREFIX = 'ts_snap_'
// Bump when a snapshot's shape changes, so an old one is never misread.
const VERSION = 3

export function readSnapshot<T>(page: string, userId: number | undefined): T | null {
  if (userId == null) return null
  try {
    const raw = localStorage.getItem(PREFIX + page)
    if (!raw) return null
    const snap = JSON.parse(raw) as { v: number; userId: number; data: T }
    return snap.v === VERSION && snap.userId === userId ? snap.data : null
  } catch {
    return null
  }
}

export function writeSnapshot<T>(page: string, userId: number, data: T) {
  try {
    localStorage.setItem(PREFIX + page, JSON.stringify({ v: VERSION, userId, data }))
  } catch { /* storage full or blocked: the snapshot is only a speed-up */ }
}

export function clearSnapshots() {
  try {
    for (const key of Object.keys(localStorage)) if (key.startsWith(PREFIX)) localStorage.removeItem(key)
  } catch { /* storage blocked */ }
}
