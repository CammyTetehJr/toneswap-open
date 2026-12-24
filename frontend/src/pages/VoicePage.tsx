import { useState, useEffect, useRef } from 'react'
import { Helmet } from 'react-helmet-async'
import { Link, useNavigate } from 'react-router-dom'
import { PencilSimple, Trash, Plus, CaretRight, Check, X, Lock, FloppyDisk } from '@phosphor-icons/react'
import { voiceApi, historyApi, VoicePageData, VoiceProfileSummary, VoiceFingerprint, RewriteItem, VoiceContext, VoiceShareStatus } from '../lib/api'
import { useAuth } from '../context/AuthContext'
import { analytics } from '../lib/analytics'
import WritingRulesTemplates from '../components/WritingRulesTemplates'
import VoiceScoreTrendChart from '../components/VoiceScoreTrendChart'
import toast from 'react-hot-toast'
import { hasProAccess } from '../lib/plan'
import { toneLabel } from '../lib/tones'
import { readSnapshot, writeSnapshot } from '../lib/pageSnapshot'
import AppShell from '../components/app/AppShell'

// What the page last loaded, painted on reload while it refreshes (lib/pageSnapshot).
interface VoiceSnapshot {
  data: VoicePageData
  approved: RewriteItem[]
  scoreTrend: { score: number; created_at: string }[]
  shareStatus: VoiceShareStatus | null
}

const TRAIT_LABELS: Record<string, string> = {
  formality: 'Formality',
  sentence_rhythm: 'Sentence rhythm',
  vocabulary: 'Vocabulary',
  structure: 'Structure',
}


const CONTEXT_OPTIONS: { value: VoiceContext; label: string }[] = [
  { value: 'general', label: 'General' },
  { value: 'linkedin', label: 'LinkedIn' },
  { value: 'twitter', label: 'Twitter' },
  { value: 'email', label: 'Email' },
]

const CONTEXT_PLACEHOLDER: Record<VoiceContext, string> = {
  general: "Paste something you've written: an email, a message, anything that sounds like you.",
  linkedin: "Paste a LinkedIn post or comment you've written.",
  twitter: "Paste a tweet or thread you've written.",
  email: "Paste an email or message you've written.",
}

const CONTEXT_BADGE: Record<VoiceContext, string> = {
  general: 'text-txt',
  linkedin: 'text-txt',
  twitter: 'text-txt',
  email: 'text-txt',
}

// Minimum words for a usable voice sample; must match handleAddSample.
const MIN_SAMPLE_WORDS = 15

function countWords(text: string): number {
  const t = text.trim()
  return t ? t.split(/\s+/).length : 0
}

function getStrengthLabel(sampleCount: number, approvedCount: number): { label: string; color: string; fill: number } {
  const total = sampleCount + approvedCount
  if (total === 0) return { label: 'No data yet', color: 'text-txt/40', fill: 0 }
  if (total <= 3) return { label: 'Getting started', color: 'text-amber-400', fill: 25 }
  if (total <= 7) return { label: 'Good match', color: 'text-txt', fill: 60 }
  return { label: 'Strong match', color: 'text-emerald-400', fill: 100 }
}

function MetricBar({ label, value, max, suffix = '' }: { label: string; value: number; max: number; suffix?: string }) {
  const pct = Math.min(100, (value / max) * 100)
  return (
    <div>
      <div className="flex items-center justify-between mb-1">
        <span className="text-xs text-txt/60">{label}</span>
        <span className="text-xs text-txt/60 font-sans">{value}{suffix}</span>
      </div>
      <div className="h-1.5 rounded-full bg-bdr dark:bg-overlay/[0.06] overflow-hidden">
        <div
          style={{ width: `${pct}%` }}
          className="h-full rounded-full bg-txt dark:bg-txt/60"
        />
      </div>
    </div>
  )
}

function OpenerChart({ openers }: { openers: { pronoun_pct: number; conjunction_pct: number; adverb_pct: number; article_pct: number; other_pct: number } }) {
  const items = [
    { label: 'Pronoun', value: openers.pronoun_pct, color: 'bg-txt dark:bg-txt/60' },
    { label: 'Article', value: openers.article_pct, color: 'bg-txt/70 dark:bg-txt/40' },
    { label: 'Adverb', value: openers.adverb_pct, color: 'bg-txt/50 dark:bg-txt/30' },
    { label: 'Conjunction', value: openers.conjunction_pct, color: 'bg-txt/40 dark:bg-txt/20' },
    { label: 'Other', value: openers.other_pct, color: 'bg-txt/25 dark:bg-txt/10' },
  ].filter(i => i.value > 0)

  return (
    <div className="space-y-1.5">
      {items.map(item => (
        <div key={item.label} className="flex items-center gap-2">
          <span className="text-xs text-txt/40 w-20 flex-shrink-0">{item.label}</span>
          <div className="flex-1 h-1.5 rounded-full bg-bdr dark:bg-overlay/[0.06] overflow-hidden">
            <div
              style={{ width: `${item.value}%` }}
              className={`h-full rounded-full ${item.color}`}
            />
          </div>
          <span className="text-xs text-txt/60 font-sans w-8 text-right">{item.value}%</span>
        </div>
      ))}
    </div>
  )
}

function WritingAnalytics({ fingerprint }: { fingerprint: VoiceFingerprint }) {
  const sl = fingerprint.sentence_length
  const vocab = fingerprint.vocabulary
  const form = fingerprint.formality
  const punct = fingerprint.punctuation
  const trans = fingerprint.transitions
  const openers = fingerprint.sentence_openers

  return (
    <div className="space-y-5">
      {/* Top stats */}
      <div className="flex items-start">
        {[
          { label: 'Words analyzed', value: fingerprint.total_words.toLocaleString() },
          { label: 'Avg sentence', value: sl ? `${sl.mean} words` : 'n/a' },
          { label: 'Vocabulary', value: vocab ? `${(vocab.type_token_ratio * 100).toFixed(0)}% unique` : 'n/a' },
          { label: 'Avg word length', value: vocab ? `${vocab.avg_word_length} chars` : 'n/a' },
        ].map((stat, i, arr) => (
          <div key={stat.label} className={`flex-1 text-center py-1 ${i < arr.length - 1 ? 'border-r border-bdr dark:border-bdr' : ''}`}>
            <p className="font-semibold text-lg sm:text-2xl text-txt">{stat.value}</p>
            <p className="font-sans text-caption text-muted mt-1">{stat.label}</p>
          </div>
        ))}
      </div>

      {/* Metrics */}
      {(sl || form || punct || trans) && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4">
          {sl && <MetricBar label="Sentence length variation" value={sl.std} max={15} />}
          {form && <MetricBar label="Passive voice" value={form.passive_voice_pct} max={50} suffix="%" />}
          {form && <MetricBar label="Contractions" value={form.contraction_per_100w} max={5} suffix="/100w" />}
          {form && <MetricBar label="Formal vocabulary" value={form.latinate_ratio * 100} max={30} suffix="%" />}
          {punct && <MetricBar label="Commas" value={punct.comma_per_100w} max={10} suffix="/100w" />}
          {trans && <MetricBar label="Transition words" value={trans.per_100w} max={5} suffix="/100w" />}
        </div>
      )}

      {/* Sentence openers */}
      {openers && (
        <div>
          <p className="text-xs text-txt/60 mb-2.5">How you start sentences</p>
          <OpenerChart openers={openers} />
        </div>
      )}
    </div>
  )
}

// Guests have no voice profile: send them to sign in.
export default function VoicePage() {
  const { user, isLoading } = useAuth()
  const navigate = useNavigate()
  useEffect(() => {
    if (!isLoading && !user) navigate('/auth', { replace: true })
  }, [user, isLoading, navigate])
  return user ? <VoicePageContent /> : null
}

function VoicePageContent() {
  const { user } = useAuth()
  const [snap] = useState(() => readSnapshot<VoiceSnapshot>('voice', user?.id))
  // load() is created on mount, before a first-visit user has loaded; read the
  // current user when saving the snapshot.
  const userRef = useRef(user)
  userRef.current = user
  const [data, setData] = useState<VoicePageData | null>(snap?.data ?? null)
  const [approved, setApproved] = useState<RewriteItem[]>(snap?.approved ?? [])
  const [scoreTrend, setScoreTrend] = useState<{ score: number; created_at: string }[]>(snap?.scoreTrend ?? [])
  const [loading, setLoading] = useState(true)
  const [newSample, setNewSample] = useState('')
  const [sampleContext, setSampleContext] = useState<VoiceContext>('general')
  const [viewContext, setViewContext] = useState<VoiceContext | 'all'>('all')
  const [submitting, setSubmitting] = useState(false)
  const [deletingId, setDeletingId] = useState<number | null>(null)
  const [switchingId, setSwitchingId] = useState<number | null>(null)

  // Edit sample state
  const [editingId, setEditingId] = useState<number | null>(null)
  const [editValue, setEditValue] = useState('')
  const [savingId, setSavingId] = useState<number | null>(null)

  // Bulk import state
  const [showImport, setShowImport] = useState(false)
  const [importText, setImportText] = useState('')
  const [importing, setImporting] = useState(false)

  // Writing rules state
  const [writingRules, setWritingRules] = useState(snap?.data.writing_rules ?? '')
  const [savedRules, setSavedRules] = useState(snap?.data.writing_rules ?? '')
  const [savingRules, setSavingRules] = useState(false)

  // Voice DNA share state
  const [shareStatus, setShareStatus] = useState<VoiceShareStatus | null>(snap?.shareStatus ?? null)
  const [shareBusy, setShareBusy] = useState(false)

  // New profile form state
  const [showNewProfileForm, setShowNewProfileForm] = useState(false)
  const [newProfileName, setNewProfileName] = useState('')
  const [creatingProfile, setCreatingProfile] = useState(false)

  // Rename state
  const [renamingId, setRenamingId] = useState<number | null>(null)
  const [renameValue, setRenameValue] = useState('')

  const isProUser = hasProAccess(user)
  const profiles = data?.profiles ?? []
  const maxProfiles = isProUser ? 3 : 1
  const canAddProfile = profiles.length < maxProfiles

  const load = () => {
    setLoading(true)
    Promise.all([
      voiceApi.getProfile().catch(() => null),
      historyApi.list().catch(() => []),
      voiceApi.getShareStatus().catch(() => null),
    ]).then(([profileData, history, share]) => {
      if (profileData) {
        setData(profileData)
        const rules = profileData.writing_rules ?? ''
        setWritingRules(rules)
        setSavedRules(rules)
      } else {
        toast.error('Failed to load voice profile')
      }
      const items = history as RewriteItem[]
      setApproved(items.filter(r => r.saved_as_style))
      // Oldest first, scored rewrites only.
      const trend = items
        .filter(r => r.voice_score != null)
        .slice()
        .reverse()
        .map(r => ({ score: r.voice_score as number, created_at: r.created_at }))
      setScoreTrend(trend)
      if (share) setShareStatus(share)
      const current = userRef.current
      if (profileData && current) {
        writeSnapshot<VoiceSnapshot>('voice', current.id, {
          data: profileData,
          approved: items.filter(r => r.saved_as_style),
          scoreTrend: trend,
          shareStatus: share ?? null,
        })
      }
    }).finally(() => setLoading(false))
  }

  const handleEnableShare = async () => {
    setShareBusy(true)
    try {
      await voiceApi.enableShare()
      const status = await voiceApi.getShareStatus()
      setShareStatus(status)
      toast.success('Voice DNA page is live')
    } catch (err) {
      const detail = (err as { message?: string })?.message || 'Failed to enable sharing'
      toast.error(detail)
    } finally {
      setShareBusy(false)
    }
  }

  const handleDisableShare = async () => {
    setShareBusy(true)
    try {
      await voiceApi.disableShare()
      setShareStatus(s => s ? { ...s, enabled: false, share_token: null, share_url: null } : null)
      toast.success('Voice DNA page is private')
    } catch {
      toast.error('Failed to disable sharing')
    } finally {
      setShareBusy(false)
    }
  }

  const handleRotateShare = async () => {
    setShareBusy(true)
    try {
      const res = await voiceApi.rotateShare()
      setShareStatus(s => s ? { ...s, share_token: res.share_token, share_url: res.share_url, enabled: true } : null)
      toast.success('New share link created. The old link no longer works.')
    } catch {
      toast.error('Failed to rotate link')
    } finally {
      setShareBusy(false)
    }
  }

  const handleCopyShare = () => {
    if (!shareStatus?.share_url) return
    const url = `${window.location.origin}${shareStatus.share_url}`
    navigator.clipboard.writeText(url).then(
      () => toast.success('Share link copied'),
      () => toast.error('Copy failed'),
    )
  }

  useEffect(() => { load() }, [])

  const handleSwitchProfile = async (profile: VoiceProfileSummary) => {
    if (profile.is_active) return
    setSwitchingId(profile.id)
    try {
      await voiceApi.activateProfile(profile.id)
      await load()
    } catch {
      toast.error('Failed to switch profile.')
    } finally {
      setSwitchingId(null)
    }
  }

  const handleCreateProfile = async () => {
    const name = newProfileName.trim()
    if (!name) return
    setCreatingProfile(true)
    try {
      await voiceApi.createProfile(name)
      setNewProfileName('')
      setShowNewProfileForm(false)
      toast.success(`Profile "${name}" created.`)
      load()
    } catch (err: any) {
      const detail = err?.message ?? 'Failed to create profile.'
      if (detail.includes('Upgrade')) {
        toast.error('Upgrade to Pro to create more voice profiles.')
      } else {
        toast.error(detail)
      }
    } finally {
      setCreatingProfile(false)
    }
  }

  const handleDeleteProfile = async (id: number) => {
    setDeletingId(id)
    try {
      await voiceApi.deleteProfile(id)
      toast.success('Profile deleted.')
      load()
    } catch (err: any) {
      toast.error(err?.message ?? 'Failed to delete profile.')
    } finally {
      setDeletingId(null)
    }
  }

  const handleRename = async (id: number) => {
    const name = renameValue.trim()
    if (!name) { setRenamingId(null); return }
    try {
      await voiceApi.renameProfile(id, name)
      setRenamingId(null)
      load()
    } catch {
      toast.error('Failed to rename profile.')
    }
  }

  const handleAddSample = async () => {
    const text = newSample.trim()
    if (!text) {
      toast.error('Please paste some text first')
      return
    }
    if (countWords(text) < MIN_SAMPLE_WORDS) {
      toast.error(`Sample should be at least ${MIN_SAMPLE_WORDS} words.`)
      return
    }
    setSubmitting(true)
    try {
      const res = await voiceApi.addSamples([text], sampleContext)
      if (res.added > 0) analytics.voiceSampleAdded('manual', res.total)
      setNewSample('')
      setSampleContext('general')
      toast.success('Sample added. Voice profile updated.')
      load()
    } catch {
      toast.error('Failed to add sample.')
    } finally {
      setSubmitting(false)
    }
  }

  const handleEditSample = async (id: number) => {
    const text = editValue.trim()
    if (!text) { setEditingId(null); return }
    setSavingId(id)
    try {
      await voiceApi.updateSample(id, text)
      setEditingId(null)
      toast.success('Sample updated.')
      load()
    } catch (err: any) {
      toast.error(err?.message ?? 'Failed to update sample.')
    } finally {
      setSavingId(null)
    }
  }

  const handleImport = async () => {
    const text = importText.trim()
    if (!text) {
      toast.error('Please paste your writing first')
      return
    }
    setImporting(true)
    try {
      const result = await voiceApi.importSamples(text)
      setImportText('')
      setShowImport(false)
      const skippedNote = result.skipped > 0 ? ` (${result.skipped} block${result.skipped !== 1 ? 's' : ''} too short, skipped)` : ''
      toast.success(`${result.added} sample${result.added !== 1 ? 's' : ''} added.${skippedNote}`)
      load()
    } catch (err: any) {
      toast.error(err?.message ?? 'Import failed.')
    } finally {
      setImporting(false)
    }
  }

  const handleDeleteSample = async (id: number) => {
    setDeletingId(id)
    try {
      await voiceApi.deleteSample(id)
      toast.success('Sample removed.')
      load()
    } catch {
      toast.error('Failed to delete sample.')
    } finally {
      setDeletingId(null)
    }
  }

  const handleUnsaveRewrite = async (id: number) => {
    setDeletingId(id)
    try {
      await historyApi.saveStyle(id)
      setApproved(prev => prev.filter(r => r.id !== id))
      analytics.saveStyleToggled('unsaved', 'voice_page')
      toast.success('Removed from approved rewrites.')
    } catch {
      toast.error('Failed to remove.')
    } finally {
      setDeletingId(null)
    }
  }

  const filteredSamples = data
    ? viewContext === 'all' ? data.samples : data.samples.filter(s => s.context === viewContext)
    : []

  const strength = getStrengthLabel(data?.sample_count ?? 0, approved.length)

  const sampleWords = countWords(newSample)
  const sampleValid = sampleWords >= MIN_SAMPLE_WORDS

  return (
    <AppShell>
    <div className="pt-10 pb-16 px-6 sm:px-8">
      <Helmet>
        <title>Your Voice Profile | ToneSwap</title>
        <meta name="robots" content="noindex,nofollow" />
      </Helmet>
      <div className="max-w-2xl mx-auto space-y-6">

        <div
          className="pt-4"
        >
          <h1 className="font-semibold text-xl sm:text-2xl text-txt">My Voice</h1>
          <p className="font-sans text-caption text-muted mt-1" style={{ letterSpacing: '0.05em' }}>Your personal writing style profile</p>
        </div>

        {/* Skeleton only with no data: load() reruns after every change, and
            swapping to the skeleton each time would flicker. */}
        {loading && !data ? (
          // Shaped like the content below so the page fills in place.
          <div aria-busy="true">
            <div aria-hidden="true" className="space-y-6">
              <div className="pb-5 border-b border-bdr">
                <div className="h-3 w-24 rounded bg-overlay/10 mb-3" />
                <div className="flex gap-2">
                  <div className="h-9 w-24 rounded-md bg-overlay/[0.07]" />
                  <div className="h-9 w-24 rounded-md bg-overlay/[0.07]" />
                </div>
              </div>
              <div className="pb-5 border-b border-bdr">
                <div className="h-3 w-28 rounded bg-overlay/10 mb-3" />
                <div className="h-4 w-64 max-w-full rounded bg-overlay/[0.07]" />
              </div>
            </div>
          </div>
        ) : (
          <>
            {/* Profile switcher */}
            {profiles.length > 0 && (
              <div
                className="pb-5 border-b border-bdr"
              >
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs text-txt/60 font-medium">Voice profiles</span>
                  {isProUser && (
                    <span className="text-xs text-txt/60">
                      {profiles.length} / {maxProfiles} profiles
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  {profiles.map(p => (
                    <div key={p.id} className="flex items-center gap-1 group">
                      {renamingId === p.id ? (
                        <div className="flex items-center gap-1">
                          <input
                            autoFocus
                            value={renameValue}
                            onChange={e => setRenameValue(e.target.value)}
                            onKeyDown={e => {
                              if (e.key === 'Enter') handleRename(p.id)
                              if (e.key === 'Escape') setRenamingId(null)
                            }}
                            className="bg-overlay/10 border border-bdr-strong dark:border-bdr px-2 py-1 text-xs text-txt focus:outline-none w-32"
                          />
                          <button onClick={() => handleRename(p.id)} className="text-txt hover:text-txt">
                            <Check className="w-3 h-3" />
                          </button>
                          <button onClick={() => setRenamingId(null)} className="text-txt/40 hover:text-txt">
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => handleSwitchProfile(p)}
                          disabled={switchingId === p.id}
                          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors border ${
                            p.is_active
                              ? 'bg-transparent text-txt border-txt'
                              : 'text-txt/60 hover:text-txt border-transparent hover:border-bdr/10'
                          } ${switchingId === p.id ? 'opacity-50' : ''}`}
                        >
                          {p.name}
                          <span className="text-txt/40">{p.sample_count}</span>
                        </button>
                      )}

                      {p.is_active && renamingId !== p.id && (
                        <button
                          onClick={() => { setRenamingId(p.id); setRenameValue(p.name) }}
                          className="opacity-0 group-hover:opacity-100 transition-opacity text-txt/40 hover:text-txt ml-0.5"
                        >
                          <PencilSimple size={14} weight="thin" />
                        </button>
                      )}

                      {profiles.length > 1 && p.is_active && renamingId !== p.id && (
                        <button
                          onClick={() => handleDeleteProfile(p.id)}
                          disabled={deletingId === p.id}
                          className="opacity-0 group-hover:opacity-100 transition-opacity text-txt/40 hover:text-red-400 ml-0.5 disabled:opacity-40"
                        >
                          <Trash size={14} weight="thin" />
                        </button>
                      )}
                    </div>
                  ))}

                  {/* New profile button */}
                  {!showNewProfileForm && (
                    canAddProfile ? (
                      <button
                        onClick={() => setShowNewProfileForm(true)}
                        className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs text-txt/40 hover:text-txt border border-dashed border-bdr/10 hover:border-txt dark:border-txt transition-colors"
                      >
                        <Plus className="w-3 h-3" />
                        New profile
                      </button>
                    ) : (
                      !isProUser && (
                        <button
                          onClick={() => window.location.href = '/dashboard'}
                          className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs text-txt/40 border border-dashed border-bdr transition-colors"
                          title="Upgrade to Pro for up to 3 voice profiles"
                        >
                          <Lock className="w-3 h-3" />
                          New profile
                          <span className="ml-0.5 px-1 py-0.5 bg-transparent text-txt rounded text-caption font-semibold">Pro</span>
                        </button>
                      )
                    )
                  )}
                </div>

                <>
                  {showNewProfileForm && (
                    <div
                      className="overflow-hidden"
                    >
                      <div className="flex items-center gap-2 mt-3 pt-3 border-t border-bdr">
                        <input
                          autoFocus
                          value={newProfileName}
                          onChange={e => setNewProfileName(e.target.value)}
                          onKeyDown={e => {
                            if (e.key === 'Enter') handleCreateProfile()
                            if (e.key === 'Escape') { setShowNewProfileForm(false); setNewProfileName('') }
                          }}
                          placeholder="Profile name (e.g. Work emails)"
                          className="flex-1 bg-overlay/[0.04] border border-bdr rounded-lg px-3 py-1.5 text-sm text-txt/80 placeholder-txt/30 focus:outline-none focus:border-txt dark:focus:border-txt transition"
                        />
                        <button
                          onClick={handleCreateProfile}
                          disabled={creatingProfile || !newProfileName.trim()}
                          className="btn-primary px-3 py-1.5 text-xs disabled:opacity-40"
                        >
                          {creatingProfile ? 'Creating...' : 'Create'}
                        </button>
                        <button
                          onClick={() => { setShowNewProfileForm(false); setNewProfileName('') }}
                          className="text-txt/40 hover:text-txt transition-colors"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  )}
                </>
              </div>
            )}

            {/* Strength indicator */}
            <div
              className="pb-5 border-b border-bdr"
            >
              <div className="flex items-center gap-3 mb-3">
                <span className="font-sans text-caption text-muted">Voice strength</span>
                <div className="flex items-center gap-1">
                  {Array.from({ length: 8 }).map((_, i) => (
                    <div key={i} className={`w-1 h-4 ${i < Math.min(data?.sample_count ?? 0, 8) ? 'bg-txt dark:bg-txt' : 'bg-bdr dark:bg-bdr'}`} />
                  ))}
                </div>
                <span className="font-sans text-caption text-txt">{strength.label}</span>
              </div>
              <div className="flex items-center gap-4 mt-2.5">
                <p className="text-xs text-txt/40">
                  {data?.sample_count ?? 0} writing sample{data?.sample_count !== 1 ? 's' : ''}
                </p>
                <span className="text-txt/25">·</span>
                <p className="text-xs text-txt/40">
                  {approved.length} approved rewrite{approved.length !== 1 ? 's' : ''}
                </p>
              </div>
            </div>

            {/* Voice match trend */}
            {scoreTrend.length >= 2 && (() => {
              const first = scoreTrend[0].score
              const last = scoreTrend[scoreTrend.length - 1].score
              const delta = last - first
              const trendLine =
                delta > 5
                  ? `Your match score is up ${delta} points since your first rewrite.`
                  : delta < -5
                  ? `Your match score is down ${Math.abs(delta)} points. Adding more samples is the fastest way to improve it.`
                  : `Your match score is steady. Adding more samples is the fastest way to improve it.`
              return (
                <div
                  className="pb-5 border-b border-bdr"
                >
                  <div className="flex items-center justify-between mb-3">
                    <span className="font-sans text-caption text-muted">
                      Voice match trend
                    </span>
                    <span className="font-sans text-caption text-muted tabular-nums">
                      {scoreTrend.length} rewrite{scoreTrend.length !== 1 ? 's' : ''}
                    </span>
                  </div>
                  <VoiceScoreTrendChart points={scoreTrend} />
                  <p className="text-xs text-txt/40 mt-2">{trendLine}</p>
                </div>
              )
            })()}

            {/* Style breakdown */}
            <div
              className="pb-5 border-b border-bdr"
            >
              <h2 className="font-sans text-caption text-muted mb-4">Style breakdown</h2>
              {data?.profile ? (
                <>
                  {data.profile.summary && (
                    <p className="text-sm text-txt/60 leading-[1.7] italic mb-5 border-l-[3px] border-txt pl-4">
                      "{data.profile.summary}"
                    </p>
                  )}
                  <div className="space-y-3">
                    {(['formality', 'sentence_rhythm', 'vocabulary', 'structure'] as const).map(key => (
                      data.profile![key] && (
                        <div key={key} className="flex items-start gap-3">
                          <span className="text-xs text-txt/40 w-28 flex-shrink-0 pt-0.5">
                            {TRAIT_LABELS[key]}
                          </span>
                          <span className="text-sm text-txt/60">{data.profile![key]}</span>
                        </div>
                      )
                    ))}
                  </div>
                </>
              ) : (
                <div className="text-center py-4">
                  <p className="text-sm text-txt/40 mb-1">No profile yet</p>
                  <p className="text-xs text-txt/40">Add writing samples below to build your voice profile</p>
                </div>
              )}
            </div>

            {/* Writing analytics */}
            {data?.fingerprint && data.fingerprint.total_words >= 10 && (
              <div
                className="pb-5 border-b border-bdr"
              >
                <span className="font-sans text-caption text-muted block mb-4">Writing analytics</span>
                <WritingAnalytics fingerprint={data.fingerprint} />
              </div>
            )}

            {/* Writing rules */}
            <div
              className="pb-5 border-b border-bdr"
            >
              <div className="flex items-center justify-between mb-2">
                <span className="font-sans text-caption text-muted">Writing rules</span>
                <span className="font-sans text-caption text-muted">{writingRules.length} / 8000</span>
              </div>
              <p className="font-sans text-caption text-muted/60 mb-3 leading-[1.7]">
                Custom instructions applied to every rewrite and composition. Tell ToneSwap what to avoid.
              </p>
              <div className="mb-3">
                <WritingRulesTemplates onSelect={(rules) => setWritingRules(rules)} />
              </div>
              <textarea
                value={writingRules}
                onChange={e => setWritingRules(e.target.value.slice(0, 8000))}
                placeholder={"e.g., Never use the word 'utilize'. Always use Oxford commas. Keep sentences under 20 words. No rhetorical questions."}
                rows={4}
                className="w-full bg-white dark:bg-surface border border-bdr-strong dark:border-bdr border-t-2 border-t-txt dark:border-t-txt/60 px-4 py-3 font-sans text-sm text-txt/80 placeholder-txt/30 focus:outline-none resize-none leading-[1.7]"
              />
              {writingRules !== savedRules && (
                <button
                  onClick={async () => {
                    setSavingRules(true)
                    try {
                      await voiceApi.saveWritingRules(writingRules)
                      setSavedRules(writingRules)
                      toast.success('Writing rules saved')
                    } catch {
                      toast.error('Failed to save writing rules')
                    } finally {
                      setSavingRules(false)
                    }
                  }}
                  disabled={savingRules}
                  className="mt-3 bg-txt text-bg font-sans text-sm px-5 py-2.5 rounded-sm hover:bg-txt/90 transition-colors disabled:opacity-50"
                >
                  {savingRules ? 'Saving...' : 'Save rules'}
                </button>
              )}
            </div>

            {/* Voice DNA sharing (Pro-gated) */}
            <div
              className="pb-5 border-b border-bdr"
            >
              <div className="flex items-center gap-2 mb-2">
                <span className="font-sans text-caption text-muted">Voice DNA page</span>
                <span className="font-sans text-caption text-txt">Pro</span>
              </div>
              <p className="font-sans text-caption text-muted/60 mb-4 leading-[1.7] max-w-lg">
                Publish a public page at a private link. Shows your fingerprint, signature words, and a paragraph generated in your voice. Share it on X, LinkedIn, or anywhere you want to show what your voice looks like.
              </p>

              {/* Loaded with the rest of the page; missing only if that request failed. */}
              {!shareStatus ? null : !shareStatus.is_pro ? (
                <div className="flex items-center gap-4">
                  <Link
                    to="/pricing"
                    className="bg-txt text-bg font-sans text-sm px-5 py-2.5 rounded-sm hover:opacity-90 transition-opacity inline-flex items-center gap-2"
                  >
                    Upgrade to Pro <Lock className="w-3.5 h-3.5" />
                  </Link>
                </div>
              ) : !shareStatus.enabled ? (
                <button
                  onClick={handleEnableShare}
                  disabled={shareBusy}
                  className="bg-txt text-bg font-sans text-sm px-5 py-2.5 rounded-sm hover:opacity-90 transition-opacity disabled:opacity-50"
                >
                  {shareBusy ? 'Publishing...' : 'Publish Voice DNA'}
                </button>
              ) : (
                <div className="space-y-3">
                  <div className="flex items-center gap-2 p-3 bg-white dark:bg-surface border border-bdr-strong dark:border-bdr">
                    <code className="flex-1 font-sans text-caption text-txt/80 truncate">
                      {window.location.origin}{shareStatus.share_url}
                    </code>
                    <button
                      onClick={handleCopyShare}
                      className="font-sans text-caption text-txt hover:text-txt whitespace-nowrap"
                    >
                      Copy
                    </button>
                  </div>
                  <div className="flex items-center gap-4">
                    <a
                      href={shareStatus.share_url ?? '#'}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-sans text-caption text-txt hover:text-txt border-b border-txt/40 hover:border-current pb-0.5"
                    >
                      View page
                    </a>
                    <button
                      onClick={handleRotateShare}
                      disabled={shareBusy}
                      className="font-sans text-caption text-muted hover:text-txt disabled:opacity-50"
                    >
                      Rotate link
                    </button>
                    <button
                      onClick={handleDisableShare}
                      disabled={shareBusy}
                      className="font-sans text-caption text-muted hover:text-red-500 disabled:opacity-50"
                    >
                      Make private
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Bulk import */}
            <div
              className="border-t-2 border-t-txt dark:border-t-txt/60 overflow-hidden"
            >
              <button
                onClick={() => setShowImport(o => !o)}
                className="w-full flex items-center justify-between p-5 text-left group"
              >
                <div className="flex items-center gap-2.5">
                  <span className="font-sans text-sm text-txt/60 group-hover:text-txt transition-colors">
                    Import your writing
                  </span>
                  <span className="font-sans text-caption text-muted">
                    Faster setup
                  </span>
                </div>
                <CaretRight className={`w-4 h-4 text-txt/40 transition-transform ${showImport ? 'rotate-90' : ''}`} />
              </button>

              <>
                {showImport && (
                  <div
                    className="overflow-hidden"
                  >
                    <div className="px-5 pb-5 border-t border-bdr pt-4">
                      <p className="text-xs text-txt/40 mb-3 leading-relaxed">
                        Paste 3-5 pieces of your own writing: emails, LinkedIn posts, reports, anything you've actually written. <strong className="text-txt/60">Separate each one with a blank line.</strong>
                      </p>
                      <textarea
                        value={importText}
                        onChange={e => setImportText(e.target.value)}
                        placeholder={"Paste your first writing sample here...\n\nPaste your second sample here (leave a blank line between each one).\n\nPaste a third sample here."}
                        rows={10}
                        className="w-full bg-white dark:bg-surface border border-bdr-strong dark:border-bdr border-t-2 border-t-txt dark:border-t-txt/60 px-3.5 py-3 text-sm text-txt/80 placeholder-muted/50 resize-none focus:outline-none focus:border-txt dark:focus:border-txt transition mb-3 font-sans text-xs leading-relaxed"
                      />
                      <div className="flex items-center gap-3">
                        <button
                          onClick={handleImport}
                          disabled={importing}
                          className="bg-txt text-bg font-sans text-sm px-5 py-2.5 rounded-sm hover:bg-txt/90 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                        >
                          {importing ? 'Importing...' : 'Import samples'}
                        </button>
                        <p className="font-sans text-caption text-muted">Up to 10 samples per import</p>
                      </div>
                    </div>
                  </div>
                )}
              </>
            </div>

            {/* Writing samples */}
            <div
              className="pb-5 border-b border-bdr"
            >
              <h2 className="font-sans text-caption text-muted mb-2">Writing samples</h2>
              <p className="text-xs text-txt/40 mb-4 leading-[1.7]">
                Tag samples by platform so ToneSwap uses the right voice for each context.
              </p>

              {/* Context selector */}
              <div className="flex mb-3 border-b border-bdr">
                {CONTEXT_OPTIONS.map(opt => (
                  <button
                    key={opt.value}
                    onClick={() => setSampleContext(opt.value)}
                    className={`relative px-4 py-2.5 font-sans text-xs flex-shrink-0 transition-colors duration-150 ${
                      sampleContext === opt.value
                        ? 'text-txt'
                        : 'text-muted hover:text-txt'
                    }`}
                  >
                    {opt.label}
                    {sampleContext === opt.value && <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-txt" />}
                  </button>
                ))}
              </div>

              <textarea
                value={newSample}
                onChange={e => setNewSample(e.target.value)}
                placeholder={CONTEXT_PLACEHOLDER[sampleContext]}
                rows={4}
                className="w-full bg-white dark:bg-surface border border-bdr-strong dark:border-bdr border-t-2 border-t-txt dark:border-t-txt/60 px-3.5 py-3 text-sm text-txt/80 placeholder-muted/50 resize-none focus:outline-none focus:border-txt dark:focus:border-txt transition mb-3"
              />
              <div className="flex items-center gap-3">
                <button
                  onClick={handleAddSample}
                  disabled={submitting || !sampleValid}
                  className="bg-txt text-bg font-sans text-sm px-5 py-2.5 rounded-sm hover:bg-txt/90 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  {submitting ? 'Analyzing...' : '+ Add sample'}
                </button>
                {sampleWords > 0 && !sampleValid && (
                  <span className="font-sans text-caption text-muted">
                    {sampleWords}/{MIN_SAMPLE_WORDS} words minimum
                  </span>
                )}
              </div>

              {/* Saved samples with context tabs */}
              {(data?.samples.length ?? 0) > 0 && (
                <div className="mt-5">
                  <div className="flex gap-1.5 mb-3 flex-wrap">
                    {(['all', ...CONTEXT_OPTIONS.map(o => o.value)] as const).map(ctx => {
                      const count = ctx === 'all'
                        ? data!.samples.length
                        : data!.samples.filter(s => s.context === ctx).length
                      if (ctx !== 'all' && count === 0) return null
                      return (
                        <button
                          key={ctx}
                          onClick={() => setViewContext(ctx)}
                          className={`px-2.5 py-1 rounded-sm font-sans text-xs transition-colors border ${
                            viewContext === ctx
                              ? 'bg-txt text-bg border-txt'
                              : 'text-muted hover:text-txt border-bdr-strong dark:border-bdr'
                          }`}
                        >
                          {ctx === 'all' ? 'All' : CONTEXT_OPTIONS.find(o => o.value === ctx)!.label}
                          <span className="ml-1 opacity-60">{count}</span>
                        </button>
                      )
                    })}
                  </div>

                  <div className="space-y-2">
                    {filteredSamples.map(sample => (
                      <div
                        key={sample.id}
                        className="border border-bdr p-3.5 group"
                      >
                        {editingId === sample.id ? (
                          <div className="flex flex-col gap-2">
                            <textarea
                              autoFocus
                              value={editValue}
                              onChange={e => setEditValue(e.target.value)}
                              rows={4}
                              className="w-full bg-overlay/[0.04] border border-bdr-strong dark:border-bdr px-3 py-2 text-xs text-txt/80 resize-none focus:outline-none focus:border-txt dark:focus:border-txt transition leading-relaxed"
                            />
                            <div className="flex items-center gap-2">
                              <button
                                onClick={() => handleEditSample(sample.id)}
                                disabled={savingId === sample.id || !editValue.trim()}
                                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-transparent text-txt dark:text-txt hover:bg-overlay/[0.06] text-xs font-medium transition-colors disabled:opacity-40"
                              >
                                <FloppyDisk className="w-3 h-3" />
                                {savingId === sample.id ? 'Saving...' : 'Save'}
                              </button>
                              <button
                                onClick={() => setEditingId(null)}
                                className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-txt/40 hover:text-txt text-xs transition-colors"
                              >
                                <X className="w-3 h-3" />
                                Cancel
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="flex items-start gap-3">
                            <div className="flex-1 min-w-0">
                              <p className="text-xs text-txt/60 line-clamp-2 leading-relaxed">{sample.text}</p>
                              <p className="text-xs text-txt/40 mt-1">
                                {sample.word_count} words
                                <span className={`ml-2 capitalize ${CONTEXT_BADGE[sample.context]}`}>
                                  {sample.context}
                                </span>
                              </p>
                            </div>
                            <div className="flex items-center gap-1.5 flex-shrink-0 mt-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                              <button
                                onClick={() => { setEditingId(sample.id); setEditValue(sample.text) }}
                                className="text-txt/40 hover:text-txt transition-colors"
                              >
                                <PencilSimple size={14} weight="thin" />
                              </button>
                              <button
                                onClick={() => handleDeleteSample(sample.id)}
                                disabled={deletingId === sample.id}
                                className="text-txt/40 hover:text-red-400 transition-colors disabled:opacity-40"
                              >
                                <Trash size={14} weight="thin" />
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Approved rewrites */}
            <div
              className="pt-5 border-t border-bdr pb-5 border-b border-bdr"
            >
              <span className="font-sans text-caption text-muted block mb-1">Approved rewrites</span>
              <p className="text-xs text-txt/40 mb-4">
                Rewrites you saved from History, used to match your preferred output per tone.
              </p>
              {approved.length === 0 ? (
                <div className="text-center py-3">
                  <p className="text-xs text-txt/40">None yet. When you get a rewrite you love, save it from History.</p>
                  <Link
                    to="/history"
                    className="inline-flex items-center gap-1 text-xs text-txt hover:text-txt transition-colors mt-2"
                  >
                    Go to History
                    <CaretRight className="w-3 h-3" />
                  </Link>
                </div>
              ) : (
                <div className="space-y-2">
                  {approved.map(item => (
                    <div
                      key={item.id}
                      className="border-b border-bdr p-3.5 flex items-start gap-3"
                    >
                      <span className="font-sans text-caption text-txt flex-shrink-0 mt-0.5">
                        {toneLabel(item.tone)}
                      </span>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs text-txt/60 line-clamp-2 leading-relaxed">{item.rewritten_text}</p>
                      </div>
                      <button
                        onClick={() => handleUnsaveRewrite(item.id)}
                        disabled={deletingId === item.id}
                        className="text-txt/40 hover:text-red-400 transition-colors flex-shrink-0 mt-0.5 disabled:opacity-40"
                      >
                        <Trash size={14} weight="thin" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* CTA */}
            <div
              className="flex items-center justify-center pt-2"
            >
              <Link
                to="/"
                className="flex items-center gap-1.5 text-sm text-txt hover:text-txt transition-colors"
              >
                Go write something
                <CaretRight className="w-4 h-4" />
              </Link>
            </div>
          </>
        )}
      </div>
    </div>
    </AppShell>
  )
}
