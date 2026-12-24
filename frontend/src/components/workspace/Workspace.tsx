import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import toast from 'react-hot-toast'
import { historyApi, paraphraseApi, type AgentEvent, type DraftCheck, type Recipient } from '../../lib/api'
import { checkSummary } from '../../lib/agentCheck'
import { analytics, type UpgradeTrigger } from '../../lib/analytics'
import { useAuth } from '../../context/AuthContext'
import { hasProAccess, guestLeftText, FREE_WORD_LIMIT, PRO_WORD_LIMIT } from '../../lib/plan'
import { storage } from '../../lib/storage'
import type { Tone } from '../../lib/tones'
import { detectInputTone } from '../../lib/readTone'
import { liveRedlineParts, redlineParts, wordCount } from '../../lib/textDiff'
import { messageTitle } from '../../lib/appShell'
import { isPrerendering, prefersReducedMotion } from '../../lib/playback'
import { EXAMPLE_RUN } from '../agent/demoRun'
import Redline, { type RedlinePart } from '../ui/Redline'
import { Button } from '../ui/Button'
import UpgradeModal from '../UpgradeModal'

// One document with an agent beside it. The run streams: the read and plan
// appear as the model writes them, then the rewrite types into the draft as
// tracked changes. Used signed in, on the homepage (an example run plays until
// the visitor takes over) and embedded on tool pages via `preset`.

export type Intent = 'polish' | 'friendlier' | 'formal' | 'shorter'

const INTENTS: { value: Intent; label: string }[] = [
  { value: 'polish', label: 'Polish' },
  { value: 'friendlier', label: 'Friendlier' },
  { value: 'formal', label: 'Formal' },
  { value: 'shorter', label: 'Shorter' },
]

// What each action asks the existing endpoint for.
const REQUEST: Record<Intent, { tone: Tone; mode: 'rewrite' | 'polish'; length?: 'shorter' }> = {
  polish: { tone: 'professional', mode: 'polish' },
  friendlier: { tone: 'casual', mode: 'rewrite' },
  formal: { tone: 'professional', mode: 'rewrite' },
  shorter: { tone: 'simple', mode: 'rewrite', length: 'shorter' },
}

const STEP_LABEL: Record<Intent, string> = {
  polish: 'Fix spelling, grammar and punctuation',
  friendlier: 'Rewrite it friendlier',
  formal: 'Rewrite it more formally',
  shorter: 'Make it shorter and plainer',
}

// Next steps offered after a run, as the person would say them.
const NEXT_LABEL: Record<Intent, string> = {
  polish: 'Polish it',
  friendlier: 'Friendlier',
  formal: 'More formal',
  shorter: 'Shorter',
}

// The four intents are the default; a page can bring its own rewrite actions,
// and Polish always stays first.
type Action = { value: string; label: string; tone: Tone; mode: 'rewrite' | 'polish'; length?: 'shorter'; step: string; next: string; pro?: boolean }

/** A page's own rewrite action: a backend tone with its label. */
export type PageAction = { value: string; label: string; tone: Tone; step: string; pro?: boolean }

const BASE_ACTIONS: Action[] = INTENTS.map(i => ({ ...i, ...REQUEST[i.value], step: STEP_LABEL[i.value], next: NEXT_LABEL[i.value] }))

const READS_AS: Record<string, string> = { casual: 'casual', professional: 'formal', academic: 'academic', creative: 'expressive' }

// Who will read it (the "To" picker). Shapes the rewrite's formality and warmth.
const RECIPIENTS: { value: Recipient; label: string }[] = [
  { value: 'manager', label: 'Your manager' },
  { value: 'colleague', label: 'A colleague' },
  { value: 'client', label: 'A client' },
  { value: 'recruiter', label: 'A recruiter or hiring manager' },
  { value: 'report', label: 'Someone on your team' },
]

const INTENT_KEY = 'ts_workspace_intent'

const EXAMPLE = `Hi Dana,

I'm so sorry to bother you again, but I just wanted to check in on the role. I know you're probably really busy, so no worries if not, but I was wondering if there's any update on the timeline at all?

Thanks so much,
Sam`

type Phase = 'editing' | 'working' | 'review'

type Run = {
  intent: string
  instruction: string
  before: string
  result: string
  seconds: number
  voiceScore: number | null
  tips: string[]
  rewriteId: number | null
  learned: boolean
  /** Guests: free runs left today, after this one. */
  guestLeft?: number
  /** Run on an example draft, not the person's own text. */
  onExample?: boolean
  read?: string | null
  plan?: string | null
  check?: DraftCheck | null
}

type Live = { before: string; text: string; read?: string; plan?: string }

interface Props {
  /** A rewrite to reopen (History "Load"): the draft, and the rewrite to review. */
  initial?: { key: number; input: string; output?: string }
  voiceSampleCount: number
  /** Where it runs: the signed-in workspace, the homepage or a tool page. */
  surface?: 'workspace' | 'home' | 'tool'
  /** Tool pages: how the page sets the workspace up. */
  preset?: Preset
  /** Bumped by the page's "Try it free": drop the example and focus the draft. */
  tryOwn?: number
  onWorkingChange?: (working: boolean) => void
}

// The example's replay timing, in ms.
const EXAMPLE_READ_MS = 1100
const EXAMPLE_PLAN_MS = 900
const EXAMPLE_WORD_MS = 45
const EXAMPLE_CHECK_MS = 600

type Example = 'waiting' | 'playing' | 'shown' | null

export type Preset = {
  /** The action to start on: one of the four, or one of `actions`. */
  intent?: string
  /** Page-specific rewrite actions shown after Polish, instead of the other three. */
  actions?: PageAction[]
  recipient?: Recipient
  /** A backend situation key (ai.py): the /email/* pages keep their tuned prompt. */
  situation?: string
  example?: string
  placeholder?: string
}

export default function Workspace({ initial, voiceSampleCount, surface = 'workspace', preset, tryOwn = 0, onWorkingChange }: Props) {
  const home = surface === 'home'
  const { user } = useAuth()
  const isPro = hasProAccess(user)
  const wordLimit = isPro ? PRO_WORD_LIMIT : FREE_WORD_LIMIT
  const usesVoice = !!user && voiceSampleCount > 0
  const actions = useMemo<Action[]>(() => preset?.actions
    ? [BASE_ACTIONS[0], ...preset.actions.map(a => ({ ...a, mode: 'rewrite' as const, next: a.label }))]
    : BASE_ACTIONS, [preset?.actions])
  const act = useCallback((v: string) => actions.find(a => a.value === v) ?? actions[0], [actions])
  // Only the four standard actions are remembered between visits.
  const storedIntent = () => {
    const v = storage.get(INTENT_KEY)
    return v && actions.some(a => a.value === v) ? v : null
  }

  const [draft, setDraft] = useState(home ? EXAMPLE_RUN.draft : initial?.input ?? '')
  // The homepage example: waiting to scroll into view, playing, or finished.
  const [example, setExample] = useState<Example>(home ? 'waiting' : null)
  const exampleTimers = useRef<number[]>([])
  const [intent, setIntent] = useState<string>(() => {
    if (home) return 'formal'
    if (preset?.intent) return preset.intent
    return storedIntent() ?? 'polish'
  })
  const [instruction, setInstruction] = useState('')
  const [recipient, setRecipient] = useState<Recipient | null>(preset?.recipient ?? null)
  const [toOpen, setToOpen] = useState(false)
  const [phase, setPhase] = useState<Phase>(initial?.output ? 'review' : 'editing')
  const [run, setRun] = useState<Run | null>(() => initial?.output
    ? { intent: 'polish', instruction: '', before: initial.input, result: initial.output, seconds: 0, voiceScore: null, tips: [], rewriteId: null, learned: false }
    : null)
  const [showChanges, setShowChanges] = useState(true)
  const [saved, setSaved] = useState(false)
  // A guest can close the signup card, except after their last free run.
  const [nudgeDismissed, setNudgeDismissed] = useState(false)
  const [upgradeReason, setUpgradeReason] = useState<UpgradeTrigger | null>(null)
  const startedAt = useRef(0)
  const [elapsed, setElapsed] = useState(0)
  const [workingWords, setWorkingWords] = useState(0)
  const [workingNote, setWorkingNote] = useState('')
  const [live, setLive] = useState<Live | null>(null)
  const liveRef = useRef<Live | null>(null)
  const frame = useRef(0)
  const draftRef = useRef<HTMLTextAreaElement>(null)
  const sectionRef = useRef<HTMLElement>(null)
  const nudgedRun = useRef<Run | null>(null)

  // Reopened from History while the dashboard is open.
  useEffect(() => {
    if (!initial) return
    if (!initial.input) setRecipient(null)
    setDraft(initial.input)
    if (initial.output) {
      setRun({ intent: 'polish', instruction: '', before: initial.input, result: initial.output, seconds: 0, voiceScore: null, tips: [], rewriteId: null, learned: false })
      setPhase('review')
    } else {
      setRun(null)
      setPhase('editing')
    }
  }, [initial])

  const words = wordCount(draft)
  const overLimit = words > wordLimit
  const readsAs = useMemo(() => {
    const t = detectInputTone(draft)
    return t ? READS_AS[t] ?? null : null
  }, [draft])

  useEffect(() => {
    if (phase !== 'working') return
    const id = setInterval(() => setElapsed((Date.now() - startedAt.current) / 1000), 100)
    return () => clearInterval(id)
  }, [phase])

  useEffect(() => { onWorkingChange?.(phase === 'working') }, [phase, onWorkingChange])

  const exampleResult = useCallback((seconds: number): Run => ({
    intent: 'formal', instruction: '', before: EXAMPLE_RUN.draft, result: EXAMPLE_RUN.result, seconds,
    voiceScore: null, tips: EXAMPLE_RUN.tips, rewriteId: null, learned: false,
    read: EXAMPLE_RUN.read, plan: EXAMPLE_RUN.plan, check: EXAMPLE_RUN.check,
  }), [])

  // Play the example once on screen. Never during prerender (the snapshot must
  // be the first frame); reduced motion gets the finished run.
  useEffect(() => {
    if (example !== 'waiting' || isPrerendering()) return
    if (prefersReducedMotion()) {
      setRun(exampleResult(0))
      setPhase('review')
      setExample('shown')
      return
    }
    const timers = exampleTimers.current
    const at = (ms: number, fn: () => void) => { timers.push(window.setTimeout(fn, ms)) }
    const play = () => {
      setExample('playing')
      startedAt.current = Date.now()
      setElapsed(0)
      setWorkingWords(wordCount(EXAMPLE_RUN.draft))
      setWorkingNote('')
      liveRef.current = { before: EXAMPLE_RUN.draft, text: '' }
      setLive(liveRef.current)
      setPhase('working')
      const paint = () => setLive(liveRef.current ? { ...liveRef.current } : null)
      let t = EXAMPLE_READ_MS
      at(t, () => { if (liveRef.current) liveRef.current.read = EXAMPLE_RUN.read; paint() })
      t += EXAMPLE_PLAN_MS
      at(t, () => { if (liveRef.current) liveRef.current.plan = EXAMPLE_RUN.plan; paint() })
      // Words with the whitespace before them, so line breaks arrive intact.
      for (const piece of EXAMPLE_RUN.result.match(/\s*\S+/g) ?? []) {
        t += EXAMPLE_WORD_MS
        at(t, () => { if (liveRef.current) liveRef.current.text += piece; paint() })
      }
      t += EXAMPLE_CHECK_MS
      at(t, () => {
        liveRef.current = null
        setLive(null)
        setRun(exampleResult((Date.now() - startedAt.current) / 1000))
        setShowChanges(true)
        setPhase('review')
        setExample('shown')
      })
    }
    const el = sectionRef.current
    if (!el || typeof IntersectionObserver === 'undefined') { play(); return }
    const io = new IntersectionObserver(entries => {
      if (entries.some(e => e.isIntersecting)) { io.disconnect(); play() }
    }, { threshold: 0.35 })
    io.observe(el)
    return () => io.disconnect()
  }, [example, exampleResult])

  useEffect(() => () => { exampleTimers.current.forEach(clearTimeout) }, [])

  // The visitor takes over from the example: stop it and hand them an empty
  // draft (or what they pasted), so they never have to clear a pre-filled box.
  const takeOver = useCallback((trigger: string, text = '') => {
    if (!example) return
    exampleTimers.current.forEach(clearTimeout)
    exampleTimers.current = []
    liveRef.current = null
    setLive(null)
    setRun(null)
    setPhase('editing')
    setDraft(text)
    analytics.homeTryOwn(trigger, example)
    setExample(null)
    const v = storedIntent()
    if (v) setIntent(v)
    requestAnimationFrame(() => draftRef.current?.focus({ preventScroll: true }))
  }, [example])

  const lastTryOwn = useRef(tryOwn)
  useEffect(() => {
    if (tryOwn === lastTryOwn.current) return
    lastTryOwn.current = tryOwn
    if (example) takeOver('hero_button')
    else requestAnimationFrame(() => draftRef.current?.focus({ preventScroll: true }))
  }, [tryOwn, example, takeOver])

  const onPaste = (e: React.ClipboardEvent) => {
    if (!example) return
    const text = e.clipboardData.getData('text/plain')
    if (!text.trim()) return
    e.preventDefault()
    takeOver('paste', text)
  }

  const chooseIntent = (v: string) => {
    setIntent(v)
    if (!(v in REQUEST)) return
    storage.set(INTENT_KEY, v)
  }

  // `next` runs another action on the rewrite itself (the Next step).
  const start = useCallback(async (next?: string) => {
    const runIntent = next ?? intent
    const text = (next && run ? run.result : phase === 'review' && run ? run.before : draft).trim()
    if (!text || phase === 'working') return
    if (wordCount(text) > wordLimit) {
      toast.error(`Keep it under ${wordLimit} words${isPro ? '' : `, or go Pro for ${PRO_WORD_LIMIT.toLocaleString('en-US')}`}`)
      return
    }
    if (next) chooseIntent(next)
    // Runs on an example (and Next on such a result) are told apart in analytics.
    const examples = [EXAMPLE_RUN.draft, EXAMPLE, preset?.example].filter(Boolean).map(e => (e as string).trim())
    const onExample = !!example || examples.includes(text) || (!!next && !!run?.onExample)
    // A real run on the example's text: it is theirs now.
    setExample(null)
    const req = act(runIntent)
    const note = req.mode === 'rewrite' && !next ? instruction.trim() : ''
    startedAt.current = Date.now()
    setElapsed(0)
    setWorkingWords(wordCount(text))
    setWorkingNote(note)
    setSaved(false)
    liveRef.current = { before: text, text: '' }
    setLive(liveRef.current)
    setPhase('working')
    // Many small pieces arrive per second: paint at most once per frame.
    const paint = () => {
      cancelAnimationFrame(frame.current)
      frame.current = requestAnimationFrame(() => setLive(liveRef.current ? { ...liveRef.current } : null))
    }
    const onEvent = (e: AgentEvent) => {
      const cur = liveRef.current
      if (!cur) return
      if (e.type === 'read') cur.read = e.text
      else if (e.type === 'plan') cur.plan = e.text
      else if (e.type === 'delta') cur.text += e.text
      else if (e.type === 'restart') cur.text = ''
      paint()
    }
    try {
      const res = await paraphraseApi.stream({ text, tone: req.tone, length: req.length, mode: req.mode, instruction: note || null, recipient, situation: preset?.situation ?? null }, onEvent)
      cancelAnimationFrame(frame.current)
      liveRef.current = null
      setLive(null)
      setRun({
        intent: runIntent, instruction: note, before: text, result: res.result,
        seconds: (Date.now() - startedAt.current) / 1000,
        voiceScore: res.voice_score ?? null, tips: res.tips ?? [],
        rewriteId: res.rewrite_id ?? null, learned: !!res.sample_added,
        read: res.read, plan: res.plan, check: res.check,
        guestLeft: user ? undefined : res.daily_remaining,
        onExample,
      })
      setShowChanges(true)
      setPhase('review')
      analytics.rewrite(req.tone, undefined, preset?.situation ?? null, {
        intent: runIntent, has_instruction: !!note, surface, next: !!next, streamed: true, on_example: onExample,
        has_read: !!res.read, check_missing: res.check?.missing.length ?? null, question_dropped: res.check?.question === 'dropped',
      })
      if (res.sample_added) analytics.voiceSampleAdded('auto')
      if (user && !storage.get('ts_first_rewrite_done')) {
        storage.set('ts_first_rewrite_done', '1')
        analytics.firstRewrite()
      }
    } catch (err: unknown) {
      cancelAnimationFrame(frame.current)
      liveRef.current = null
      setLive(null)
      setPhase(run ? 'review' : 'editing')
      const e = err as { code?: string; message?: string }
      if (e.code === 'pro_tone') {
        // The server refused a Pro style: show the upsell, not an error.
        analytics.upgradePromptShown('pro_feature')
        setUpgradeReason('pro_feature')
      } else if (e.code === 'guest_limit' || e.code === 'daily_limit') {
        analytics.upgradePromptShown(e.code)
        setUpgradeReason(e.code)
      } else {
        toast.error(e.message ?? 'Something went wrong. Try again.')
      }
    }
  }, [draft, phase, run, intent, instruction, recipient, wordLimit, isPro, user, example, preset, surface, act])

  // Cmd/Ctrl+Enter runs the agent from anywhere in the workspace.
  const onKeyDown = (e: React.KeyboardEvent) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      e.preventDefault()
      start()
    }
  }

  // Off the workspace, copies report surface 'editor' with `place` telling
  // the pages apart, to keep one analytics series.
  const copyProps = (via: 'button' | 'select') =>
    surface === 'workspace' ? { via, signed_in: !!user } : { via, signed_in: !!user, place: surface }
  const copySurface = surface === 'workspace' ? 'workspace' : 'editor'
  const copy = async () => {
    if (!run) return
    try {
      await navigator.clipboard.writeText(run.result)
    } catch {
      toast.error('Could not copy. Select the text and copy it instead.')
      return
    }
    analytics.resultCopied(copySurface, copyProps('button'))
    toast.success('Copied')
  }

  // A manual select-and-copy counts too, once per result; not on the example.
  const selectCopied = useRef<Run | null>(null)
  const onResultCopy = () => {
    if (!run || example || selectCopied.current === run) return
    if (!window.getSelection()?.toString().trim()) return
    selectCopied.current = run
    analytics.resultCopied(copySurface, copyProps('select'))
  }

  const keepEditing = () => {
    if (!run) return
    setDraft(run.result)
    setRun(null)
    setPhase('editing')
    requestAnimationFrame(() => draftRef.current?.focus())
  }

  const undo = () => {
    if (!run) return
    setDraft(run.before)
    setRun(null)
    setPhase('editing')
  }

  const soundsLikeMe = async () => {
    if (!run?.rewriteId || saved) return
    setSaved(true)
    try {
      const updated = await historyApi.saveStyle(run.rewriteId)
      analytics.saveStyleToggled('saved', 'workspace')
      if (updated.sample_added) analytics.voiceSampleAdded('save_style')
    } catch {
      setSaved(false)
      toast.error('Could not save that. Try again.')
    }
  }

  const parts = useMemo(
    () => (run && showChanges ? redlineParts(run.before, run.result) : null),
    [run, showChanges]
  )
  const working = phase === 'working'
  const shownIntent = working || !run ? intent : run.intent
  const streaming = working && !!live?.text.trim()
  // Long documents skip the live diff (too slow) and show the text as it comes.
  const liveParts = useMemo<RedlinePart[] | null>(() => {
    if (!streaming || !live) return null
    return liveRedlineParts(live.before, live.text)
  }, [streaming, live])
  const rewriteTitle = `${act(shownIntent).step}${usesVoice && shownIntent !== 'polish' ? ', in your voice' : ''}`

  const status = working
    ? { text: 'Working', live: true }
    : phase === 'review' && run
      ? { text: run.seconds ? `Done in ${run.seconds.toFixed(1)}s` : 'Opened', live: false }
      : { text: draft.trim() ? 'Ready' : 'Idle', live: false }
  const title = messageTitle(run?.before ?? draft)
  const recipientLabel = RECIPIENTS.find(r => r.value === recipient)?.label
  // Embedded on a public page, whose headline is the h1.
  const Title = surface === 'workspace' ? 'h1' : 'p'
  // After a guest's run; the last free run gets a card that cannot be dismissed.
  const guestNudge = !user && phase === 'review' && run?.guestLeft !== undefined
    ? (run.guestLeft <= 0 ? 'last_free' : nudgeDismissed ? null : 'post_rewrite')
    : null
  useEffect(() => {
    if (guestNudge && run && nudgedRun.current !== run) {
      nudgedRun.current = run
      analytics.signupNudgeShown(guestNudge)
    }
  }, [guestNudge, run])
  const kbd = navigator.platform?.includes('Mac') ? '⌘↵' : 'Ctrl ↵'
  const chip = (on: boolean) =>
    `h-8 rounded-md border px-3 text-caption transition-colors ${on ? 'border-txt/60 text-txt' : 'border-bdr text-txt/75 hover:bg-surface-hover hover:text-txt'}`

  return (
    <>
    <section
      ref={sectionRef}
      aria-label="Workspace"
      onKeyDown={onKeyDown}
      onPaste={onPaste}
      className="grid min-h-full lg:h-full lg:grid-cols-[minmax(0,1fr)_360px]"
    >
      <div className="flex min-h-0 min-w-0 flex-col">
        <div className="flex h-14 flex-none items-center gap-3 border-b border-bdr px-4 sm:px-6">
          <Title className="min-w-0 flex-1 truncate text-small font-semibold text-txt sm:text-body">{title}</Title>
          <div className="relative">
            <button
              type="button"
              onClick={() => setToOpen(o => !o)}
              aria-haspopup="listbox"
              aria-expanded={toOpen}
              className="flex h-8 items-center gap-1.5 rounded-md border border-bdr px-2.5 text-caption text-txt/80 hover:bg-surface-hover transition-colors"
            >
              <span className="text-muted">To</span>
              <span className="max-w-[160px] truncate">{recipientLabel ?? 'Anyone'}</span>
            </button>
            {toOpen && (
              <>
                <button type="button" aria-label="Close" className="fixed inset-0 z-10 cursor-default" onClick={() => setToOpen(false)} />
                <ul role="listbox" aria-label="Who will read it" className="absolute right-0 top-10 z-20 w-60 rounded-lg border border-bdr-strong bg-surface p-1 shadow-[0_16px_48px_-12px_rgb(0_0_0/0.45)]">
                  {[{ value: null, label: 'Anyone' } as { value: Recipient | null; label: string }, ...RECIPIENTS].map(r => (
                    <li key={r.label}>
                      <button
                        type="button"
                        role="option"
                        aria-selected={recipient === r.value}
                        onClick={() => { setRecipient(r.value); setToOpen(false) }}
                        className={`flex w-full items-center justify-between rounded px-2.5 py-1.5 text-left text-small hover:bg-surface-hover ${recipient === r.value ? 'text-txt' : 'text-txt/75'}`}
                      >
                        {r.label}
                        {recipient === r.value && <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-txt" />}
                      </button>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-6 sm:px-6">
          <div className="mx-auto max-w-[680px]">
            <div className="rounded-lg border border-bdr-strong bg-surface">
              <div className="flex min-h-[48px] flex-wrap items-center gap-2 border-b border-bdr py-2 pl-4 pr-2.5">
                <span className="flex flex-1 items-center gap-2 text-small font-medium text-txt">
                  {streaming ? 'Rewriting your draft' : phase === 'review' ? 'Result' : 'Your draft'}
                  {example && <span className="rounded-full border border-bdr px-2 py-px text-caption font-normal text-muted">Example</span>}
                </span>
                {example && (
                  <Button variant={example === 'shown' ? 'primary' : 'secondary'} onClick={() => takeOver('try_own')} className="!h-7 !px-2.5 !text-caption">
                    Try your own email
                  </Button>
                )}
                {phase === 'editing' && !draft && (
                  <button type="button" onClick={() => { setDraft(preset?.example ?? EXAMPLE); draftRef.current?.focus() }} className="px-1.5 text-caption text-muted hover:text-txt transition-colors">
                    Try an example
                  </button>
                )}
                {phase === 'review' && run && !example && (
                  <>
                    {parts !== null || !showChanges ? (
                      <div role="group" aria-label="Show" className="flex gap-0.5 rounded-md bg-surface-hover p-0.5">
                        {[[true, 'Changes'], [false, 'Clean']].map(([v, label]) => (
                          <button
                            key={String(label)}
                            type="button"
                            aria-pressed={showChanges === v}
                            onClick={() => setShowChanges(v as boolean)}
                            className={`h-6 rounded px-2 text-caption transition-colors ${showChanges === v ? 'bg-bg text-txt' : 'text-muted hover:text-txt'}`}
                          >
                            {label as string}
                          </button>
                        ))}
                      </div>
                    ) : null}
                    <Button variant="secondary" onClick={copy} className="!h-7 !px-2.5 !text-caption">Copy</Button>
                  </>
                )}
              </div>

              <div
                className={`relative min-h-[280px] ${example ? 'cursor-text' : ''}`}
                onClick={example && example !== 'waiting' ? () => takeOver('click') : undefined}
              >
                {streaming && live ? (
                  <div className="px-5 py-4" aria-busy="true">
                    {liveParts
                      ? <Redline parts={liveParts} className="whitespace-pre-wrap text-body text-txt" trailing={<Caret />} />
                      : <p className="whitespace-pre-wrap text-body text-txt">{live.text.replace(/^\s+/, '')}<Caret /></p>}
                  </div>
                ) : phase === 'review' && run ? (
                  <div className="px-5 py-4" data-result onCopy={onResultCopy}>
                    {parts
                      ? <Redline parts={parts} className="whitespace-pre-wrap text-body text-txt" />
                      : <p className="whitespace-pre-wrap text-body text-txt">{run.result}</p>}
                  </div>
                ) : (
                  <textarea
                    ref={draftRef}
                    value={draft}
                    onChange={e => setDraft(e.target.value)}
                    onFocus={example ? () => takeOver('focus') : undefined}
                    readOnly={working}
                    aria-label="Your draft"
                    placeholder={preset?.placeholder ?? 'Paste or write the message you want to get right.'}
                    className={`absolute inset-0 h-full w-full resize-none bg-transparent px-5 py-4 text-body text-txt placeholder:text-muted focus:outline-none ${working ? 'text-txt/60' : ''}`}
                  />
                )}
                {working && (
                  <span aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-px overflow-hidden">
                    <span className="agent-scan block h-px w-1/3 bg-live" />
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-bdr px-4 py-2 text-caption text-muted">
                <span className={`tabular-nums ${overLimit && phase === 'editing' ? 'text-redline' : ''}`}>
                  {streaming && live ? wordCount(live.text) : phase === 'review' && run ? wordCount(run.result) : words}
                  {phase === 'editing' && words > wordLimit * 0.8 ? ` of ${wordLimit}` : ''} words
                </span>
                {phase === 'review' && run && !example ? (
                  <span className="flex items-center gap-3">
                    <button type="button" onClick={undo} className="hover:text-txt transition-colors">Undo</button>
                    <button type="button" onClick={keepEditing} className="hover:text-txt transition-colors">Edit the result</button>
                  </span>
                ) : (
                  <span>{kbd} to run</span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Composer */}
        <div className="flex-none border-t border-bdr px-4 pb-4 pt-3 sm:px-6">
          <div className="mx-auto flex max-w-[680px] flex-col gap-2">
            <div role="group" aria-label="What should the agent do?" className="flex flex-wrap gap-1.5">
              {actions.map(i => (
                <button key={i.value} type="button" aria-pressed={intent === i.value} onClick={() => chooseIntent(i.value)} className={chip(intent === i.value)}>
                  {i.label}
                  {i.pro && !isPro && <span className="ml-1.5 text-caption text-muted">Pro</span>}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2 rounded-lg border border-bdr-strong bg-surface py-1.5 pl-3.5 pr-1.5 focus-within:border-txt/40">
              {act(intent).mode === 'rewrite' ? (
                <input
                  value={instruction}
                  onChange={e => setInstruction(e.target.value.slice(0, 300))}
                  aria-label="Tell the agent anything else (optional)"
                  placeholder="Tell the agent what you want, like “say no politely”, or just press Run"
                  className="h-8 min-w-0 flex-1 bg-transparent text-small text-txt placeholder:text-muted focus:outline-none"
                />
              ) : (
                <p className="min-w-0 flex-1 text-small text-muted">Fixes spelling, grammar and punctuation. Nothing else changes.</p>
              )}
              <Button
                onClick={() => start()}
                disabled={working || (phase !== 'review' && (!draft.trim() || overLimit))}
                className="!h-8"
              >
                {working ? 'Working' : phase === 'review' ? (intent === 'polish' ? 'Polish the original' : 'Run again') : 'Run'}
                <span className="hidden text-caption opacity-60 sm:inline">{kbd}</span>
              </Button>
            </div>
          </div>
        </div>
      </div>

      <aside aria-label="Agent" aria-live="polite" className="flex min-h-0 flex-col border-t border-bdr lg:border-l lg:border-t-0">
        <div className="flex h-14 flex-none items-center justify-between border-b border-bdr px-5">
          <span className="text-small font-semibold text-txt">Agent</span>
          <span className={`flex items-center gap-1.5 text-caption ${status.live ? 'text-live' : 'text-muted'}`}>
            <span className={`h-1.5 w-1.5 rounded-full ${status.live ? 'agent-pulse bg-live' : 'bg-muted'}`} />
            {status.text}
          </span>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
          {phase === 'editing' && !run ? (
            <div className="flex flex-col gap-3 text-small leading-relaxed text-muted">
              <p>Paste the message you want to get right, pick what you want and press Run.</p>
              <p>You'll see how I read it, my plan, the rewrite typing into your draft as tracked changes, and what I checked.</p>
              {!user ? (
                <p><Link to="/auth?mode=signup&src=workspace" className="text-txt underline underline-offset-4">Sign up</Link> to have it learn your voice.</p>
              ) : voiceSampleCount === 0 ? (
                <p><Link to="/voice" className="text-txt underline underline-offset-4">Add a few of your emails</Link> and I'll match how you write.</p>
              ) : null}
            </div>
          ) : (
            <ol className="flex flex-col">
              {working ? (
                shownIntent === 'polish' ? (
                  // Polish fixes errors and writes no read or plan.
                  <>
                    <Step state="live" title={STEP_LABEL.polish} detail={`${workingWords} words, ${elapsed.toFixed(1)}s`} />
                    <Step state="pending" title="Check nothing you said was dropped" detail="" last />
                  </>
                ) : (
                  <>
                    <Step
                      state={live?.read ? 'done' : 'live'}
                      title="Read your draft"
                      detail={live?.read ?? `${workingWords} words${readsAs && !run ? `, reads ${readsAs}` : ''}`}
                    />
                    {live?.read && <Step state={live.plan ? 'done' : 'live'} title="Plan" detail={live.plan ?? ''} />}
                    <Step
                      state={live?.plan || streaming ? 'live' : 'pending'}
                      title={rewriteTitle}
                      detail={live?.plan || streaming
                        ? `${streaming && live ? `${wordCount(live.text)} words so far, ` : ''}${elapsed.toFixed(1)}s${workingNote ? `, and: ${workingNote}` : ''}`
                        : ''}
                    />
                    <Step state="pending" title="Check nothing you said was dropped" detail="" last />
                  </>
                )
              ) : run && (
                <>
                  <Step state="done" title="Read your draft" detail={run.read ?? `${wordCount(run.before)} words`} />
                  {run.plan && <Step state="done" title="Plan" detail={run.plan} />}
                  <Step
                    state="done"
                    title={`${act(run.intent).step}${usesVoice && run.intent !== 'polish' ? ', in your voice' : ''}`}
                    detail={run.seconds ? `${wordCount(run.before)} to ${wordCount(run.result)} words, ${run.seconds.toFixed(1)}s${run.instruction ? `, and: ${run.instruction}` : ''}` : 'Reopened from your recent messages'}
                  />
                  {(() => {
                    const c = checkSummary(run.check)
                    const voice = run.voiceScore != null
                      ? `Sounds ${run.voiceScore}% like you.`
                      : !user ? 'Sign up to check rewrites against your voice.'
                        // With samples, no score means the rewrite was under 40 words.
                        : voiceSampleCount > 0 ? 'Too short to compare with your voice.' : null
                    if (!c && !voice) return null
                    return <Step state={c?.warn ? 'warn' : 'done'} title="Check" detail={[c?.text, voice].filter(Boolean).join(' ')} last />
                  })()}
                </>
              )}
            </ol>
          )}

          {example === 'shown' && (
            <div className="agent-in mt-2 flex flex-col gap-3 rounded-lg border border-bdr-strong p-4">
              <p className="text-small text-txt">That was an example. Now paste yours.</p>
              <p className="text-small text-muted">Free, no account needed, 3 runs a day.</p>
              <Button onClick={() => takeOver('agent_panel')} className="!h-8 self-start">Try your own email</Button>
            </div>
          )}

          {guestNudge && (
            <div className={`agent-in relative mt-2 mb-5 flex flex-col gap-3 rounded-lg border p-4 ${guestNudge === 'last_free' ? 'border-txt/60' : 'border-bdr-strong'}`}>
              <p className="pr-6 text-small font-medium text-txt">
                {guestNudge === 'last_free' ? 'That was your last free run today.' : 'Keep this and teach it your voice.'}
              </p>
              {guestNudge === 'post_rewrite' && (
                <button type="button" onClick={() => setNudgeDismissed(true)} aria-label="Dismiss" className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded text-muted hover:text-txt transition-colors">
                  <svg aria-hidden viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M4 4l8 8M12 4l-8 8" /></svg>
                </button>
              )}
              <p className="text-small text-muted">
                {guestNudge === 'last_free'
                  ? 'Sign up free to keep going: 14 days of Pro with no card, then 5 runs a day that learn to sound like you.'
                  : `A free account learns how you write. ${guestLeftText(run?.guestLeft ?? 0)} Pro is free for 14 days, no card.`}
              </p>
              <Link
                to={`/auth?mode=signup&src=${surface}_workspace`}
                onClick={() => analytics.signupNudgeClicked(guestNudge)}
                className="inline-flex h-8 items-center self-start rounded-md bg-txt px-3 text-small font-medium text-bg hover:bg-txt/85 transition-colors"
              >
                {guestNudge === 'last_free' ? 'Keep going, free' : 'Sign up free'}
              </Link>
            </div>
          )}

          {phase === 'review' && run && (
            <div className="mt-2 flex flex-col gap-5">
              {run.tips.length > 0 && (
                <div className="agent-in flex flex-col gap-2">
                  <span className="text-caption text-muted">What changed</span>
                  <ul className="flex flex-col gap-2 text-small text-txt/80">
                    {run.tips.slice(0, 4).map((t, i) => <li key={i} className="flex gap-2"><Dot />{t}</li>)}
                  </ul>
                </div>
              )}
              {run.seconds > 0 && !example && (
                <div className="agent-in flex flex-col gap-2">
                  <span className="text-caption text-muted">Next</span>
                  <div className="flex flex-wrap gap-1.5">
                    {actions.filter(i => i.value !== run.intent).map(i => (
                      <button key={i.value} type="button" onClick={() => start(i.value)} className={chip(false)}>
                        {i.next}
                      </button>
                    ))}
                  </div>
                  <span className="text-caption text-muted">Or tell me what to change below.</span>
                </div>
              )}
              {run.learned && <p className="text-caption text-muted">Learned from this draft: your voice profile has one more sample.</p>}
              {user && run.rewriteId && (
                <div className="border-t border-bdr pt-4">
                  <button type="button" onClick={soundsLikeMe} disabled={saved} className="text-small text-txt/70 hover:text-txt disabled:text-muted transition-colors">
                    {saved ? 'Saved. Future rewrites will sound more like this.' : 'This sounds like me'}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </aside>

      <UpgradeModal reason={upgradeReason} onClose={() => setUpgradeReason(null)} voiceSampleCount={voiceSampleCount} />
    </section>
    </>
  )
}

function Caret() {
  return <span aria-hidden className="agent-caret ml-px inline-block h-[18px] w-0.5 translate-y-[3px] bg-live" />
}

function Dot() {
  return <span aria-hidden className="mt-2 h-1 w-1 flex-none rounded-full bg-muted" />
}

function Step({ state, title, detail, last = false }: { state: 'done' | 'live' | 'pending' | 'warn'; title: string; detail: string; last?: boolean }) {
  return (
    <li className="agent-in relative flex gap-3 pb-5">
      {!last && <span aria-hidden className="absolute left-[4.5px] top-4 bottom-0 w-px bg-bdr" />}
      <span aria-hidden className="relative mt-[5px] flex h-2.5 w-2.5 flex-none items-center justify-center">
        {state === 'live'
          ? <span className="agent-pulse h-2.5 w-2.5 rounded-full bg-live shadow-[0_0_0_4px_rgb(var(--color-live)/0.18)]" />
          : state === 'warn'
            ? <span className="h-2.5 w-2.5 rounded-full bg-redline" />
          : state === 'done'
            ? <span className="h-2.5 w-2.5 rounded-full bg-txt/90" />
            : <span className="h-2.5 w-2.5 rounded-full border border-bdr-strong bg-bg" />}
      </span>
      <span className="min-w-0">
        <span className={`block text-small font-medium ${state === 'live' ? 'text-live' : state === 'pending' ? 'text-muted' : 'text-txt'}`}>{title}</span>
        {detail && <span className="mt-0.5 block text-small text-txt/70 break-words">{detail}</span>}
      </span>
    </li>
  )
}
