import { useEffect, useState } from 'react'

const POLL_INTERVAL = 3 * 60 * 1000

export function useVersionCheck(): boolean {
  const [isStale, setIsStale] = useState(false)

  useEffect(() => {
    let baseline: string | null = null

    const check = async () => {
      if (document.hidden) return
      try {
        const res = await fetch('/version.json', { cache: 'no-store' })
        if (!res.ok) return
        const { v } = await res.json()
        const version = String(v)
        if (baseline === null) {
          baseline = version
        } else if (baseline !== version) {
          setIsStale(true)
        }
      } catch {
        // Network error: try again next interval.
      }
    }

    check()
    const id = setInterval(check, POLL_INTERVAL)
    return () => clearInterval(id)
  }, [])

  return isStale
}
