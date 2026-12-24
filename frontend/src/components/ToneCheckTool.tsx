import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { toneCheckApi, type ToneCheckResponse } from '../lib/api'
import { analytics } from '../lib/analytics'
import { useAuth } from '../context/AuthContext'
import { wordCount } from '../lib/textDiff'
import { Button } from './ui/Button'

// The email tone checker: the read comes from the model, the signals are
// counted on the server. "Fix it" hands the draft to the workspace the way
// History reopens a rewrite. ph-no-capture keeps the email and the read (which
// quotes it) out of session recordings.

const EXAMPLE = `Hi Dana,

I'm so sorry to bother you again, but I just wanted to check in on the role. I know you're probably really busy, so no worries if not, but I was wondering if there's any update on the timeline at all?

Thanks so much!!
Sam`

const MAX_WORDS = 500

export default function ToneCheckTool() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [text, setText] = useState('')
  const [checking, setChecking] = useState(false)
  const [result, setResult] = useState<ToneCheckResponse | null>(null)
  const [checkedText, setCheckedText] = useState('')
  const [error, setError] = useState('')
  const words = wordCount(text)

  const check = async () => {
    const draft = text.trim()
    if (!draft || checking) return
    setChecking(true)
    setError('')
    try {
      const res = await toneCheckApi.check(draft)
      setResult(res)
      setCheckedText(draft)
      analytics.toneChecked({ words: wordCount(draft), tone: res.tone, issues: res.issues.length, signed_in: !!user })
    } catch (err: unknown) {
      setError((err as { message?: string }).message ?? 'Could not check that email. Try again.')
    } finally {
      setChecking(false)
    }
  }

  // Open the workspace with this email in it (through sign-up for guests).
  const fix = () => {
    analytics.toneCheckNext('fix', !!user)
    try { sessionStorage.setItem('ts_load_item', JSON.stringify({ input: checkedText })) } catch { /* storage blocked */ }
    navigate(user ? '/dashboard' : '/auth?mode=signup&src=tone_checker')
  }

  return (
    <div className="ph-no-capture rounded-lg border border-bdr-strong bg-surface">
      <div className="flex h-12 items-center justify-between gap-3 border-b border-bdr px-5">
        <span className="text-small font-medium text-txt">Your email</span>
        <span className="flex items-center gap-4 text-caption text-muted">
          {!text && (
            <button type="button" onClick={() => setText(EXAMPLE)} className="hover:text-txt transition-colors">
              Try an example
            </button>
          )}
          <span className={`tabular-nums ${words > MAX_WORDS ? 'text-redline' : ''}`}>{words} words</span>
        </span>
      </div>
      <textarea
        value={text}
        onChange={e => setText(e.target.value)}
        onKeyDown={e => { if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') { e.preventDefault(); check() } }}
        aria-label="Your email"
        placeholder="Paste the email you're about to send"
        rows={8}
        className="block w-full resize-y bg-transparent px-5 py-4 text-body text-txt placeholder:text-muted focus:outline-none"
      />
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-bdr px-5 py-4">
        <p className="text-caption text-muted">Free, no account. Your email is not stored.</p>
        <Button onClick={check} disabled={words < 5 || words > MAX_WORDS || checking}>
          {checking ? 'Checking' : 'Check the tone'}
        </Button>
      </div>

      {error && <p className="border-t border-bdr px-5 py-4 text-small text-redline">{error}</p>}

      {result && (
        <div aria-live="polite" className="border-t border-bdr px-5 py-5">
          <p className="text-caption text-muted">Reads as</p>
          <p className="mt-1 text-title font-semibold text-txt">{result.tone || 'Hard to say'}</p>
          {result.read && <p className="mt-3 max-w-prose text-body text-txt">{result.read}</p>}

          {result.issues.length > 0 ? (
            <ul className="mt-4 flex flex-col gap-2">
              {result.issues.map((issue, i) => (
                <li key={i} className="flex gap-2 text-small text-txt/80">
                  <span aria-hidden className="mt-2 h-1 w-1 flex-none rounded-full bg-redline" />
                  {issue}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-4 text-small text-muted">Nothing stands out. It reads well as it is.</p>
          )}
          {result.suggestion && (
            <p className="mt-4 text-small text-txt"><span className="text-muted">Change first: </span>{result.suggestion}</p>
          )}

          <dl className="mt-6 grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-3">
            {result.signals.map(s => (
              <div key={s.key}>
                <dt className="text-caption text-muted">{s.label}</dt>
                <dd className={`text-small font-medium tabular-nums ${s.note ? 'text-redline' : 'text-txt'}`}>{s.value}</dd>
                {s.note && <dd className="mt-0.5 text-caption text-muted">{s.note}</dd>}
              </div>
            ))}
          </dl>

          <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-bdr pt-5">
            <Button onClick={fix}>Fix it in your voice</Button>
          </div>
          <p className="mt-3 text-caption text-muted">
            {user ? 'Opens your workspace with this email in it.' : 'Free account, 14 days of Pro, no card. Your email opens in the workspace.'}
          </p>
        </div>
      )}
    </div>
  )
}
