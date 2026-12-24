import { useEffect, useState, useRef } from 'react'
import { Helmet } from 'react-helmet-async'
import { useNavigate, useSearchParams, useLocation } from 'react-router-dom'
import { CheckCircle, XCircle } from '@phosphor-icons/react'
import { creditsApi, historyApi, voiceApi, BalanceResponse, RewriteItem, DATA_CHANGED_EVENT } from '../lib/api'
import { useAuth } from '../context/AuthContext'
import VoiceOnboardingModal from '../components/VoiceOnboardingModal'
import Workspace from '../components/workspace/Workspace'
import AppShell from '../components/app/AppShell'
import { readSnapshot, writeSnapshot } from '../lib/pageSnapshot'
import { session } from '../lib/storage'

// The dashboard is the workspace; recent messages, voice, usage and plan live
// in the sidebar (components/app/AppShell).

// Arrives as one update; the last one is kept as a snapshot for reloads.
interface DashboardData {
  balance: BalanceResponse | null
  recent: RewriteItem[]
  hasRewritten: boolean
  voiceSampleCount: number
  activeProfileName?: string
}

// Same geometry as .ts-app-skeleton in index.html, so the hand-over is invisible.
function DashboardSkeleton() {
  return (
    <div className="flex h-[100dvh]" aria-busy="true">
      <div className="hidden w-[240px] flex-none flex-col gap-3 border-r border-bdr px-4 py-4 lg:flex" aria-hidden="true">
        <div className="flex items-center gap-2"><span className="h-6 w-6 rounded-md bg-txt" /><span className="h-4 w-24 rounded bg-overlay/10" /></div>
        <span className="mt-2 h-9 rounded-md bg-overlay/10" />
        <span className="mt-3 h-3 w-16 rounded bg-overlay/[0.07]" />
        <span className="h-4 w-44 rounded bg-overlay/[0.07]" />
        <span className="h-4 w-40 rounded bg-overlay/[0.07]" />
        <span className="h-4 w-36 rounded bg-overlay/[0.07]" />
      </div>
      <div className="flex min-w-0 flex-1 flex-col" aria-hidden="true">
        <div className="h-14 border-b border-bdr" />
        <div className="px-4 py-6 sm:px-6"><div className="mx-auto h-80 max-w-[680px] rounded-lg border border-bdr-strong bg-surface" /></div>
      </div>
    </div>
  )
}

export default function Dashboard() {
  const { user, isLoading, refreshUser } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [params] = useSearchParams()

  const [data, setData] = useState<DashboardData | null>(() => readSnapshot<DashboardData>('dashboard', user?.id))
  const dataRef = useRef(data)
  dataRef.current = data
  // Bumped when a rewrite or any other change lands, to refetch quietly.
  const [dataVersion, setDataVersion] = useState(0)
  const [loaded, setLoaded] = useState<{ key: number; input: string; output?: string } | undefined>(undefined)
  const [showVoiceOnboarding, setShowVoiceOnboarding] = useState(false)
  const onboardingTriggered = useRef(false)
  // Cleared on unmount only: the effects that start them re-run before they fire.
  const timers = useRef<number[]>([])
  useEffect(() => () => timers.current.forEach(clearTimeout), [])

  const subStatus = params.get('sub')

  useEffect(() => {
    if (!isLoading && !user) navigate('/auth', { replace: true })
  }, [user, isLoading, navigate])

  // Payment return: refresh the account so the plan reflects it.
  useEffect(() => {
    if (subStatus === 'success') refreshUser()
  }, [subStatus, refreshUser])

  // A rewrite chosen on History, handed over through sessionStorage.
  useEffect(() => {
    const raw = session.get('ts_load_item')
    if (!raw) return
    session.remove('ts_load_item')
    try {
      const item = JSON.parse(raw)
      setLoaded({ key: Date.now(), input: item.input ?? '', output: item.output || undefined })
    } catch { /* invalid JSON, ignore */ }
  }, [location.key])

  // A fresh signup lands here: put the cursor in the draft.
  useEffect(() => {
    const justSignedUp = (location.state as { justSignedUp?: boolean } | null)?.justSignedUp
    if (!justSignedUp) return
    navigate(location.pathname, { replace: true, state: {} })
    timers.current.push(window.setTimeout(() => (document.querySelector('section[aria-label="Workspace"] textarea') as HTMLTextAreaElement | null)?.focus(), 200))
  }, [location.state, location.pathname, navigate])

  // One update for all requests; a failed one keeps the snapshot's value.
  useEffect(() => {
    if (!user) return
    let cancelled = false
    Promise.allSettled([creditsApi.balance(), historyApi.list(), voiceApi.getProfile()]).then(([b, h, v]) => {
      if (cancelled) return
      const prev = dataRef.current
      const items = h.status === 'fulfilled' ? h.value : null
      const voice = v.status === 'fulfilled' ? v.value : null
      const active = voice?.profiles?.find(x => x.is_active)
      const next: DashboardData = {
        balance: b.status === 'fulfilled' ? b.value : prev?.balance ?? null,
        recent: items ? items.slice(0, 8) : prev?.recent ?? [],
        hasRewritten: items ? items.length > 0 : prev?.hasRewritten ?? false,
        voiceSampleCount: voice ? voice.sample_count : prev?.voiceSampleCount ?? 0,
        activeProfileName: voice ? (voice.profiles && voice.profiles.length > 1 && active ? active.name : undefined) : prev?.activeProfileName,
      }
      setData(next)
      writeSnapshot('dashboard', user.id, next)
    })
    return () => { cancelled = true }
  }, [user, dataVersion])

  useEffect(() => {
    const onChange = () => setDataVersion(v => v + 1)
    window.addEventListener(DATA_CHANGED_EVENT, onChange)
    return () => window.removeEventListener(DATA_CHANGED_EVENT, onChange)
  }, [])

  const hasRewritten = data?.hasRewritten ?? false

  // Voice onboarding, after the first rewrite (not on signup).
  useEffect(() => {
    if (user && user.voice_onboarding_completed === false && hasRewritten && !onboardingTriggered.current) {
      onboardingTriggered.current = true
      timers.current.push(window.setTimeout(() => setShowVoiceOnboarding(true), 400))
    }
  }, [user, hasRewritten])

  if (isLoading || !user || !data) return <DashboardSkeleton />

  const { voiceSampleCount } = data

  return (
    <>
    <Helmet>
      <title>Workspace | ToneSwap</title>
      <meta name="robots" content="noindex,nofollow" />
    </Helmet>
    {showVoiceOnboarding && (
      <VoiceOnboardingModal
        onComplete={() => { setShowVoiceOnboarding(false); refreshUser() }}
        onSkip={() => { setShowVoiceOnboarding(false); refreshUser() }}
      />
    )}
    <AppShell
      data={{ recent: data.recent, balance: data.balance, voiceSampleCount }}
      onOpen={item => setLoaded({ key: item.id, input: item.original_text, output: item.rewritten_text })}
      onNew={() => setLoaded({ key: Date.now(), input: '' })}
    >
      {subStatus === 'success' && (
        <div className="flex items-start gap-3 border-b border-bdr bg-surface px-6 py-3">
          <CheckCircle className="mt-0.5 h-4 w-4 flex-shrink-0 text-txt" />
          <div>
            <p className="text-small font-medium text-txt">Your Pro subscription is active</p>
            <p className="mt-0.5 text-caption text-muted">You now have 100 rewrites a day and full voice learning.</p>
          </div>
        </div>
      )}
      {subStatus === 'cancel' && (
        <div className="flex items-center gap-3 border-b border-bdr bg-surface px-6 py-3">
          <XCircle className="h-4 w-4 flex-shrink-0 text-muted" />
          <p className="text-small text-txt/80">Checkout was cancelled. No charges were made.</p>
        </div>
      )}
      <Workspace initial={loaded} voiceSampleCount={voiceSampleCount} />
    </AppShell>
    </>
  )
}
