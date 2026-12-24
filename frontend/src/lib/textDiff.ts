import type { RedlinePart } from '../components/ui/Redline'

// Word-level tracked changes between a draft and its rewrite, as Redline
// parts. Each word keeps the whitespace after it, so paragraphs and line
// breaks survive (an email is mostly its line breaks). Words are compared
// without that whitespace, so reflowing a line is not counted as an edit.
// Returns null past MAX_CELLS (a long document would take too long to diff);
// the caller then shows the rewrite without changes marked.
const MAX_CELLS = 2_500_000

type Token = { word: string; text: string }

function tokenize(s: string): Token[] {
  const out: Token[] = []
  const re = /(\S+)(\s*)/g
  let m: RegExpExecArray | null
  const lead = s.match(/^\s*/)?.[0] ?? ''
  if (lead) out.push({ word: '', text: lead })
  while ((m = re.exec(s))) out.push({ word: m[1], text: m[1] + m[2] })
  return out
}

export function redlineParts(before: string, after: string): RedlinePart[] | null {
  const a = tokenize(before).filter(t => t.word)
  const b = tokenize(after)
  const bw = b.filter(t => t.word)
  const m = a.length
  const n = bw.length
  if (m * n > MAX_CELLS) return null

  // Longest common subsequence of words.
  const dp: Uint32Array[] = Array.from({ length: m + 1 }, () => new Uint32Array(n + 1))
  for (let i = 1; i <= m; i++)
    for (let j = 1; j <= n; j++)
      dp[i][j] = a[i - 1].word === bw[j - 1].word ? dp[i - 1][j - 1] + 1 : Math.max(dp[i - 1][j], dp[i][j - 1])

  type Op = { kind: 'same' | 'ins' | 'del'; text: string }
  const ops: Op[] = []
  let i = m, j = n
  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && a[i - 1].word === bw[j - 1].word) {
      ops.push({ kind: 'same', text: bw[j - 1].text }); i--; j--
    } else if (j > 0 && (i === 0 || dp[i][j - 1] >= dp[i - 1][j])) {
      ops.push({ kind: 'ins', text: bw[j - 1].text }); j--
    } else {
      // A deleted word takes one space so struck words do not run together.
      ops.push({ kind: 'del', text: a[i - 1].word + ' ' }); i--
    }
  }
  ops.reverse()

  // Merge runs of the same kind into single parts.
  const parts: RedlinePart[] = []
  let kind: Op['kind'] | null = null
  let buf = ''
  const flush = () => {
    if (!buf || !kind) return
    parts.push(kind === 'same' ? buf : kind === 'ins' ? { ins: buf } : { del: buf })
  }
  for (const op of ops) {
    if (op.kind !== kind) { flush(); kind = op.kind; buf = '' }
    buf += op.text
  }
  flush()
  return parts
}

export const wordCount = (s: string) => s.trim().split(/\s+/).filter(Boolean).length

// Tracked changes for a rewrite still being written (the streamed workspace
// run). A plain diff marks the whole unwritten rest of the draft as deleted,
// and puts it before the new words. Deletions after the last word the partial
// rewrite and the draft share are the part the agent has not reached yet, so
// they are left off until it does.
export function liveRedlineParts(before: string, partial: string): RedlinePart[] | null {
  const parts = redlineParts(before, partial.replace(/^\s+/, ''))
  if (!parts) return null
  let lastSame = -1
  parts.forEach((p, i) => { if (typeof p === 'string') lastSame = i })
  return parts.filter((p, i) => i <= lastSame || typeof p === 'string' || !('del' in p))
}
