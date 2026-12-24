// Storage can be blocked (privacy settings, sandboxed frames) or full:
// reads then return null and writes do nothing.
function safe(area: () => Storage) {
  return {
    get(key: string): string | null {
      try { return area().getItem(key) } catch { return null }
    },
    set(key: string, value: string) {
      try { area().setItem(key, value) } catch { /* blocked or full */ }
    },
    remove(key: string) {
      try { area().removeItem(key) } catch { /* blocked */ }
    },
  }
}

export const storage = safe(() => localStorage)
export const session = safe(() => sessionStorage)
