import { storage } from './storage'
import type { Tone } from './tones'

const BASE = '/api'

function getToken(): string | null {
  return storage.get('ts_token')
}

// Fired after any non-GET request, so pages painted from a snapshot refresh it.
export const DATA_CHANGED_EVENT = 'ts:data-changed'

// Throws { status, message, code? }. A gateway timeout is an HTML page, not JSON.
async function throwFor(res: Response): Promise<never> {
  const err = await res.json().catch(() => ({
    detail: res.status === 504 || res.status === 502 ? 'This took too long to finish. Please try again.' : 'Request failed',
  }))
  const detail = typeof err.detail === 'object' ? err.detail : { message: err.detail }
  throw { status: res.status, ...detail }
}

async function request<T>(
  method: string,
  path: string,
  body?: unknown,
): Promise<T> {
  const token = getToken()
  const headers: Record<string, string> = {}
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  if (token) headers['Authorization'] = `Bearer ${token}`

  const res = await fetch(`${BASE}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  })

  if (!res.ok) await throwFor(res)

  if (method !== 'GET') window.dispatchEvent(new Event(DATA_CHANGED_EVENT))
  if (res.status === 204) return undefined as T
  return res.json()
}

export interface AuthResponse {
  token: string
  user: UserInfo
  /** True only when this request created an account (/auth/google serves both). */
  is_new?: boolean
}

export interface UserInfo {
  id: number
  email: string
  voice_onboarding_completed: boolean
  subscription_status: string | null
  subscription_period_end: string | null
  /** Pro features unlocked: subscription or running trial. */
  is_pro: boolean
  /** In the 14-day no-card Pro trial. */
  on_trial?: boolean
  trial_ends_at?: string | null
  /** Whether rewrites may add the user's own text to their voice profile. */
  voice_learning_enabled: boolean
}

export const authApi = {
  signup: (email: string, password: string) =>
    request<AuthResponse>('POST', '/auth/signup', { email, password }),
  login: (email: string, password: string) =>
    request<AuthResponse>('POST', '/auth/login', { email, password }),
  googleAuth: (id_token: string) =>
    request<AuthResponse>('POST', '/auth/google', { id_token }),
  me: () => request<UserInfo>('GET', '/auth/me'),
  forgotPassword: (email: string) =>
    request<void>('POST', '/auth/forgot-password', { email }),
  resetPassword: (token: string, password: string) =>
    request<void>('POST', '/auth/reset-password', { token, password }),
  deleteAccount: () =>
    request<void>('DELETE', '/auth/account'),
  logoutAll: () =>
    request<AuthResponse>('POST', '/auth/logout-all'),
  changeEmail: (new_email: string, password: string) =>
    request<{ message: string }>('POST', '/auth/change-email', { new_email, password }),
  updatePreferences: (prefs: { voice_learning_enabled: boolean }) =>
    request<UserInfo>('PATCH', '/auth/preferences', prefs),
}

export interface VoiceBreakdownItem {
  category: string
  label: string
  score: number
}

export interface ParaphraseResponse {
  result: string
  daily_remaining: number
  rewrite_id?: number
  voice_score?: number
  voice_breakdown?: VoiceBreakdownItem[]
  tips?: string[]
  /** The agent's Read and Plan lines (rewrites only, when the model wrote them). */
  read?: string | null
  plan?: string | null
  /** What of the draft survived: names, numbers, dates, links, the question. */
  check?: DraftCheck | null
  sample_added?: boolean
}

export interface DraftCheck {
  kept: string[]
  missing: string[]
  question?: 'kept' | 'dropped' | null
}

export type LengthOption = 'shorter' | 'same' | 'longer'

export type ParaphraseMode = 'rewrite' | 'polish'

/** What the agent sends while it works (POST /api/paraphrase/stream). */
export type AgentEvent =
  | { type: 'read' | 'plan'; text: string }
  | { type: 'delta'; text: string }
  | { type: 'restart' }

function paraphraseBody(text: string, tone: Tone, length?: LengthOption, mode: ParaphraseMode = 'rewrite', situation?: string | null, instruction?: string | null, recipient?: Recipient | null) {
  return {
    text,
    tone,
    ...(length && length !== 'same' ? { length } : {}),
    ...(mode !== 'rewrite' ? { mode } : {}),
    // Situations shape rewrites only; polish ignores them.
    ...(situation && mode === 'rewrite' ? { situation } : {}),
    // Backend caps the instruction at 300 chars.
    ...(instruction?.trim() && mode === 'rewrite' ? { instruction: instruction.trim().slice(0, 300) } : {}),
    ...(recipient && mode === 'rewrite' ? { recipient } : {}),
  }
}

/** Who will read the message (backend ai.RECIPIENTS). */
export type Recipient = 'manager' | 'client' | 'colleague' | 'recruiter' | 'report'

export const paraphraseApi = {
  /** Streamed rewrite: `onEvent` gets the read, plan and rewrite pieces; errors throw like `request`. */
  stream: async (
    opts: { text: string; tone: Tone; length?: LengthOption; mode?: ParaphraseMode; instruction?: string | null; recipient?: Recipient | null; situation?: string | null },
    onEvent: (e: AgentEvent) => void,
  ): Promise<ParaphraseResponse> => {
    const token = getToken()
    const res = await fetch(`${BASE}/paraphrase/stream`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify(paraphraseBody(opts.text, opts.tone, opts.length, opts.mode ?? 'rewrite', opts.situation, opts.instruction, opts.recipient)),
    })
    if (!res.ok) await throwFor(res)

    let done: ParaphraseResponse | null = null
    const handle = (line: string) => {
      if (!line.trim()) return
      const e = JSON.parse(line)
      if (e.type === 'done') {
        const { type: _type, ...rest } = e
        done = rest as ParaphraseResponse
      } else if (e.type === 'error') {
        throw { status: e.status, message: e.message }
      } else {
        onEvent(e as AgentEvent)
      }
    }
    if (res.body) {
      const reader = res.body.getReader()
      const decoder = new TextDecoder()
      let buf = ''
      for (;;) {
        const { value, done: end } = await reader.read()
        if (end) break
        buf += decoder.decode(value, { stream: true })
        let nl: number
        while ((nl = buf.indexOf('\n')) >= 0) {
          handle(buf.slice(0, nl))
          buf = buf.slice(nl + 1)
        }
      }
      handle(buf + decoder.decode())
    } else {
      (await res.text()).split('\n').forEach(handle)
    }
    if (!done) throw { status: 502, message: 'Something went wrong. Try again.' }
    window.dispatchEvent(new Event(DATA_CHANGED_EVENT))
    return done
  },
}

export interface BalanceResponse {
  daily_remaining: number
  daily_limit: number
  is_pro?: boolean
}

export const creditsApi = {
  balance: () => request<BalanceResponse>('GET', '/credits/balance'),
  subscribe: (plan: 'monthly' | 'annual') =>
    request<{ checkout_url: string }>('POST', '/credits/subscribe', { plan }),
  portal: () =>
    request<{ portal_url: string }>('POST', '/credits/portal'),
}

// Email tone checker: public, no account, spends no daily rewrite.
export interface ToneSignal {
  key: string
  label: string
  value: string
  /** Why it matters, when the value is worth attention; empty otherwise. */
  note: string
}

export interface ToneCheckResponse {
  tone: string
  read: string
  issues: string[]
  suggestion: string
  signals: ToneSignal[]
}

export const toneCheckApi = {
  check: (text: string) => request<ToneCheckResponse>('POST', '/tone-check', { text }),
}

export interface RewriteItem {
  id: number
  original_text: string
  rewritten_text: string
  tone: string
  word_count: number
  saved_as_style: boolean
  share_token: string | null
  voice_score: number | null
  created_at: string
}

export interface SharedRewrite {
  original_text: string
  rewritten_text: string
  tone: string
  word_count: number
  created_at: string
}

export interface SaveStyleResponse extends RewriteItem {
  // True when this toggle created a new voice sample.
  sample_added?: boolean
}

export const historyApi = {
  list: (tone?: string, offset = 0, limit = 50) => {
    const params = new URLSearchParams()
    if (tone) params.set('tone', tone)
    if (offset) params.set('offset', String(offset))
    params.set('limit', String(limit))
    const qs = params.toString()
    return request<RewriteItem[]>('GET', `/history?${qs}`)
  },
  delete: (id: number) => request<void>('DELETE', `/history/${id}`),
  saveStyle: (id: number) => request<SaveStyleResponse>('PATCH', `/history/${id}/save-style`),
  toggleShare: (id: number) => request<RewriteItem>('PATCH', `/history/${id}/share`),
  getShared: (token: string) => request<SharedRewrite>('GET', `/history/shared/${token}`),
}

export type VoiceContext = 'general' | 'linkedin' | 'twitter' | 'email'

export interface VoiceProfile {
  formality: string
  sentence_rhythm: string
  vocabulary: string
  structure: string
  summary: string
  writing_rules: string | null
}

export interface VoiceSampleItem {
  id: number
  text: string
  word_count: number
  context: VoiceContext
  created_at: string
}

export interface VoiceProfileSummary {
  id: number
  name: string
  is_active: boolean
  sample_count: number
  has_analysis: boolean
}

export interface VoiceFingerprint {
  version: number
  sample_count: number
  total_words: number
  sentence_length?: { mean: number; std: number; min: number; max: number }
  vocabulary?: { type_token_ratio: number; avg_word_length: number; unique_word_ratio: number }
  punctuation?: { comma_per_100w: number; semicolon_per_100w: number; exclamation_per_100w: number; question_per_100w: number }
  formality?: { passive_voice_pct: number; contraction_per_100w: number; latinate_ratio: number }
  paragraph?: { avg_sentences_per_para: number }
  transitions?: { per_100w: number }
  sentence_openers?: { pronoun_pct: number; conjunction_pct: number; adverb_pct: number; article_pct: number; other_pct: number }
}

export interface VoicePageData {
  profiles: VoiceProfileSummary[]
  profile: VoiceProfile | null
  fingerprint: VoiceFingerprint | null
  writing_rules: string | null
  sample_count: number
  samples: VoiceSampleItem[]
}

export interface PublicStats {
  users: number
  rewrites: number
}

export const statsApi = {
  get: () => request<PublicStats>('GET', '/stats'),
}

export interface VoiceDNASignatureMove {
  text: string
  occurrences: number
  samples: number
  type: 'word' | 'phrase'
}

export interface VoiceDNABaseline {
  sentence_length_mean: number
  type_token_ratio: number
  avg_word_length: number
  passive_voice_pct: number
  contraction_per_100w: number
  latinate_ratio: number
  comma_per_100w: number
  source: 'aggregated' | 'fallback'
  sample_profiles: number
}

export interface VoiceDNADistinctiveStat {
  label: string
  value: string
  metric: string
}

export interface VoiceDNAPublicData {
  snapshot_at: string | null
  sample_count: number
  fingerprint: VoiceFingerprint
  baseline: VoiceDNABaseline
  distinctive_stat: VoiceDNADistinctiveStat | null
  signature_moves: VoiceDNASignatureMove[]
  in_voice_paragraph: string
  summary: string | null
}

export interface VoiceShareStatus {
  enabled: boolean
  share_token: string | null
  share_url: string | null
  has_paragraph: boolean
  is_pro: boolean
}

export const voiceApi = {
  submitOnboarding: (samples: string[]) =>
    request<VoiceProfile>('POST', '/voice/onboarding', { samples }),
  skipOnboarding: () =>
    request<void>('POST', '/voice/skip'),
  getProfile: () =>
    request<VoicePageData>('GET', '/voice/profile'),
  addSamples: (samples: string[], context: VoiceContext = 'general') =>
    request<{ added: number; total: number }>('POST', '/voice/samples', { samples, context }),
  deleteSample: (id: number) =>
    request<void>('DELETE', `/voice/samples/${id}`),
  saveWritingRules: (writing_rules: string) =>
    request<{ writing_rules: string | null }>('PATCH', '/voice/profile/rules', { writing_rules }),
  createProfile: (name: string) =>
    request<VoiceProfileSummary>('POST', '/voice/profiles', { name }),
  activateProfile: (id: number) =>
    request<void>('POST', `/voice/profiles/${id}/activate`),
  deleteProfile: (id: number) =>
    request<void>('DELETE', `/voice/profiles/${id}`),
  renameProfile: (id: number, name: string) =>
    request<{ id: number; name: string }>('PATCH', `/voice/profiles/${id}`, { name }),
  importSamples: (text: string) =>
    request<{ added: number; total: number; skipped: number }>('POST', '/voice/import', { text }),
  updateSample: (id: number, text: string) =>
    request<{ id: number; text: string; word_count: number }>('PATCH', `/voice/samples/${id}`, { text }),
  // Share controls: Pro only, owner only.
  getShareStatus: () =>
    request<VoiceShareStatus>('GET', '/voice/share/status'),
  enableShare: () =>
    request<{ share_token: string; share_url: string }>('POST', '/voice/share/enable'),
  disableShare: () =>
    request<void>('POST', '/voice/share/disable'),
  rotateShare: () =>
    request<{ share_token: string; share_url: string }>('POST', '/voice/share/rotate'),
  // Public, no auth.
  getPublicDNA: (token: string) =>
    request<VoiceDNAPublicData>('GET', `/voice/share/${token}`),
}
