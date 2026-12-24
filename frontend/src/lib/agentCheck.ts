import type { DraftCheck } from './api'

// The Check step in words: what survived, or what to add back.
export function checkSummary(c?: DraftCheck | null): { text: string; warn: boolean } | null {
  if (!c) return null
  const dropped = c.question === 'dropped'
  if (c.missing.length || dropped) {
    const parts: string[] = []
    if (c.missing.length) parts.push(`Not in the rewrite: ${listOf(c.missing)}.`)
    if (dropped) parts.push('Your question is no longer a question.')
    parts.push('Add back anything that matters before you send.')
    return { text: parts.join(' '), warn: true }
  }
  // The question first, so it never disappears into "and 3 more".
  const kept = c.question === 'kept' ? ['your question', ...c.kept] : c.kept
  if (kept.length) return { text: `Kept ${listOf(kept)}.`, warn: false }
  return { text: 'No names, dates or numbers to keep.', warn: false }
}

function listOf(items: string[]): string {
  const shown = items.slice(0, 4)
  const more = items.length - shown.length
  if (more > 0) return `${shown.join(', ')} and ${more} more`
  return shown.length > 1 ? `${shown.slice(0, -1).join(', ')} and ${shown[shown.length - 1]}` : shown[0]
}
