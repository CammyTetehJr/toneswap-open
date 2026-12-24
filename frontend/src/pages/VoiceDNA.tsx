import { useEffect, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { ArrowRight } from '@phosphor-icons/react'
import { Helmet } from 'react-helmet-async'
import { voiceApi, VoiceDNAPublicData } from '../lib/api'

// Must match IN_VOICE_PROMPT in backend/app/services/voice_dna.py.
const IN_VOICE_PROMPT_LABEL = '"A Sunday afternoon."'

function formatSnapshotDate(iso: string | null): string {
  if (!iso) return ''
  const d = new Date(iso)
  return d.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })
}

// The fingerprint stores only mean and std, so this draws a normal-curve
// approximation of sentence lengths, not real counts.
function RhythmHistogram({
  mean,
  std,
  baselineMean,
}: { mean: number; std: number; baselineMean: number }) {
  const buckets = [
    { label: '1-5', mid: 3 },
    { label: '6-10', mid: 8 },
    { label: '11-15', mid: 13 },
    { label: '16-20', mid: 18 },
    { label: '21-25', mid: 23 },
    { label: '26-30', mid: 28 },
    { label: '31+', mid: 35 },
  ]
  const sigma = Math.max(std || 4, 2)
  const gauss = (x: number, mu: number) =>
    Math.exp(-((x - mu) ** 2) / (2 * sigma * sigma))
  const userVals = buckets.map(b => gauss(b.mid, mean))
  const baseVals = buckets.map(b => gauss(b.mid, baselineMean || 18))
  const norm = (vals: number[]) => {
    const max = Math.max(...vals, 0.001)
    return vals.map(v => v / max)
  }
  const userN = norm(userVals)
  const baseN = norm(baseVals)

  return (
    <div className="mt-8">
      <div className="grid grid-cols-7 gap-px bg-bdr">
        {buckets.map((b, i) => (
          <div key={b.label} className="bg-bg relative pt-6 pb-4 flex flex-col items-center">
            {/* User bar and baseline bar */}
            <div className="relative h-24 w-full flex items-end justify-center gap-1 px-1">
              <div
                style={{ height: `${userN[i] * 100}%` }}
                className="w-3 bg-txt"
              />
              <div
                style={{ height: `${baseN[i] * 100}%` }}
                className="w-3 bg-txt/20"
              />
            </div>
            <span className="font-sans text-caption text-txt/40 mt-2">{b.label}</span>
          </div>
        ))}
      </div>
      <div className="flex items-center gap-5 mt-4 font-sans text-caption text-txt/40">
        <span className="flex items-center gap-2">
          <span className="w-3 h-3 bg-txt" /> You
        </span>
        <span className="flex items-center gap-2">
          <span className="w-3 h-3 bg-txt/20" /> ToneSwap baseline
        </span>
      </div>
    </div>
  )
}

// A large numeral with a caption, optionally with a bar against the baseline.
function BigStat({
  label,
  value,
  unit,
  userPct,
  baselinePct,
}: {
  label: string
  value: string
  unit?: string
  userPct?: number
  baselinePct?: number
}) {
  return (
    <div className="py-6">
      <p className="font-sans text-caption text-txt/40 mb-3">
        {label}
      </p>
      <div className="flex items-baseline gap-2">
        <span
          className="font-semibold text-txt"
          style={{
            fontSize: 'clamp(48px, 8vw, 88px)',
            letterSpacing: '-0.03em',
            lineHeight: 1,
            fontVariantNumeric: 'tabular-nums lining-nums',
          }}
        >
          {value}
        </span>
        {unit && (
          <span className="font-sans text-small text-txt/40">{unit}</span>
        )}
      </div>
      {userPct !== undefined && baselinePct !== undefined && (
        <div className="mt-4 space-y-2">
          <div className="relative h-1 bg-bdr">
            <div
              className="absolute top-0 left-0 h-full bg-txt"
              style={{ width: `${Math.min(100, userPct)}%` }}
            />
          </div>
          <div className="relative h-1 bg-bdr">
            <div
              className="absolute top-0 left-0 h-full bg-txt/25"
              style={{ width: `${Math.min(100, baselinePct)}%` }}
            />
          </div>
          <div className="flex items-center justify-between font-sans text-caption text-txt/40">
            <span>You {userPct.toFixed(0)}%</span>
            <span>Baseline {baselinePct.toFixed(0)}%</span>
          </div>
        </div>
      )}
    </div>
  )
}

export default function VoiceDNA() {
  const { token } = useParams<{ token: string }>()
  const [data, setData] = useState<VoiceDNAPublicData | null>(null)
  const [error, setError] = useState(false)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!token) return
    voiceApi.getPublicDNA(token)
      .then(setData)
      .catch(() => setError(true))
      .finally(() => setLoading(false))
  }, [token])

  if (loading) {
    return (
      <div className="min-h-screen pt-24 px-6 sm:px-8 pb-16">
        <div className="max-w-3xl mx-auto space-y-8 animate-pulse">
          <div className="h-3 w-32 bg-overlay/[0.08]" />
          <div className="h-14 w-3/4 bg-overlay/[0.06]" />
          <div className="h-4 w-1/2 bg-overlay/[0.04]" />
        </div>
      </div>
    )
  }

  if (error || !data) {
    return (
      <div className="min-h-screen pt-24 px-6 sm:px-8 pb-16">
        <div className="max-w-2xl mx-auto py-16 text-center">
          <h1
            className="font-semibold text-3xl sm:text-4xl text-txt mb-3"
          >
            Voice profile not found
          </h1>
          <p className="font-sans text-small text-txt/60 mb-8 leading-[1.8]">
            This link may have expired, been rotated, or never existed.
          </p>
          <Link to="/" className="btn-primary text-sm inline-flex items-center gap-2">
            Build your own voice profile
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    )
  }

  const fp = data.fingerprint
  const vocab = fp.vocabulary
  const form = fp.formality
  const sl = fp.sentence_length
  const base = data.baseline
  const snapshot = formatSnapshotDate(data.snapshot_at)

  // Fallback hero line when no metric is strongly distinctive.
  const heroLine = data.distinctive_stat?.value
    || (data.summary
      ? data.summary.split(/[.!?]/)[0].trim() + '.'
      : 'A voice profile built from your own writing.')

  const vocabPct = vocab ? Math.min(100, vocab.type_token_ratio * 100) : 0
  const basePct = base ? Math.min(100, base.type_token_ratio * 100) : 0

  return (
    <>
      <Helmet>
        <title>Voice DNA | ToneSwap</title>
        <meta name="description" content={heroLine.slice(0, 160)} />
        <meta name="robots" content="noindex,nofollow" />
        <meta property="og:title" content="Voice DNA | ToneSwap" />
        <meta property="og:description" content={heroLine.slice(0, 160)} />
        <meta property="og:type" content="article" />
        <meta name="twitter:card" content="summary_large_image" />
      </Helmet>

      <div className="min-h-screen pt-24 px-6 sm:px-8 pb-16">
        <article className="max-w-3xl mx-auto">
          {/* Hero */}
          <div
          >
            <p className="font-sans text-caption text-txt/40 mb-6">
              Voice DNA
              {snapshot && <span className="text-txt/25"> &middot; {snapshot}</span>}
            </p>
            <h1
              className="font-semibold text-4xl sm:text-5xl lg:text-6xl text-txt leading-[1.08] mb-6 max-w-2xl"
            >
              {heroLine}
            </h1>
            {data.summary && (
              <p className="font-sans text-small text-txt/60 leading-[1.9] max-w-xl">
                {data.summary}
              </p>
            )}
          </div>

          {/* Rhythm */}
          {sl && sl.mean > 0 && (
            <section
              className="mt-16 pt-10 border-t border-bdr"
            >
              <p className="font-sans text-caption text-txt/40 mb-3">
                Rhythm
              </p>
              <h2
                className="font-semibold text-2xl sm:text-3xl text-txt max-w-xl leading-tight"
              >
                How sentences land.
              </h2>
              <p className="font-sans text-caption text-txt/60 mt-3 leading-[1.8] max-w-lg">
                Your average sentence is{' '}
                <span className="text-txt">{sl.mean.toFixed(0)} words</span>.
                ToneSwap writers average {base.sentence_length_mean.toFixed(0)}.
              </p>
              <RhythmHistogram mean={sl.mean} std={sl.std || 4} baselineMean={base.sentence_length_mean} />
            </section>
          )}

          {/* Signature moves */}
          {data.signature_moves.length > 0 && (
            <section
              className="mt-16 pt-10 border-t border-bdr"
            >
              <p className="font-sans text-caption text-txt/40 mb-3">
                Signature moves
              </p>
              <h2
                className="font-semibold text-2xl sm:text-3xl text-txt max-w-xl leading-tight mb-2"
              >
                Words you reach for.
              </h2>
              <p className="font-sans text-caption text-txt/60 leading-[1.8] max-w-lg">
                Words and phrases that show up across more than one of your samples.
              </p>
              <ul className="mt-10 grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-8">
                {data.signature_moves.map((move, i) => (
                  <li
                    key={move.text}
                    className="border-l-2 border-txt pl-5"
                  >
                    <p className="font-semibold text-2xl text-txt">
                      {move.type === 'phrase' ? (
                        <em>"{move.text}"</em>
                      ) : (
                        move.text
                      )}
                    </p>
                    <p className="font-sans text-caption text-txt/40 mt-2">
                      {move.occurrences}x &middot; in {move.samples} samples
                    </p>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Vocabulary + Formality numerals */}
          {(vocab || form) && (
            <section
              className="mt-16 pt-10 border-t border-bdr"
            >
              <p className="font-sans text-caption text-txt/40 mb-3">
                The numbers
              </p>
              <h2
                className="font-semibold text-2xl sm:text-3xl text-txt max-w-xl leading-tight"
              >
                Your writing by the measure.
              </h2>
              <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 gap-px bg-bdr">
                {vocab && (
                  <div className="bg-bg px-6">
                    <BigStat
                      label="Vocabulary richness"
                      value={`${(vocab.type_token_ratio * 100).toFixed(0)}%`}
                      userPct={vocabPct}
                      baselinePct={basePct}
                    />
                  </div>
                )}
                {vocab && (
                  <div className="bg-bg px-6">
                    <BigStat
                      label="Avg word length"
                      value={vocab.avg_word_length.toFixed(1)}
                      unit="chars"
                    />
                  </div>
                )}
                {form && (
                  <div className="bg-bg px-6">
                    <BigStat
                      label="Active voice"
                      value={`${Math.max(0, Math.min(100, 100 - form.passive_voice_pct)).toFixed(0)}%`}
                      userPct={Math.max(0, 100 - form.passive_voice_pct)}
                      baselinePct={Math.max(0, 100 - base.passive_voice_pct)}
                    />
                  </div>
                )}
                {form && (
                  <div className="bg-bg px-6">
                    <BigStat
                      label="Contractions"
                      value={form.contraction_per_100w.toFixed(1)}
                      unit="per 100w"
                    />
                  </div>
                )}
              </div>
            </section>
          )}

          {/* What you sound like */}
          {data.in_voice_paragraph && (
            <section
              className="mt-16 pt-10 border-t border-bdr"
            >
              <p className="font-sans text-caption text-txt/40 mb-3">
                What you sound like
              </p>
              <h2
                className="font-semibold text-2xl sm:text-3xl text-txt max-w-xl leading-tight mb-3"
              >
                A short paragraph, in your voice.
              </h2>
              <p className="font-sans text-caption text-txt/60 leading-[1.8] max-w-lg">
                ToneSwap generated this on the prompt {IN_VOICE_PROMPT_LABEL}
              </p>
              <blockquote
                className="mt-8 border-l-2 border-txt pl-6 font-semibold text-lg sm:text-xl text-txt leading-[1.7]"
              >
                {data.in_voice_paragraph}
              </blockquote>
            </section>
          )}

          {/* CTA footer */}
          <div
            className="mt-16 pt-10 border-t border-bdr flex flex-col sm:flex-row sm:items-center sm:justify-between gap-5"
          >
            <div>
              <p
                className="font-semibold text-xl text-txt mb-1"
              >
                Want a voice profile of your own?
              </p>
              <p className="font-sans text-caption text-txt/60">
                ToneSwap builds one from your writing. Free to try.
              </p>
            </div>
            <Link
              to="/"
              className="btn-primary text-sm inline-flex items-center gap-2 flex-shrink-0"
            >
              Build yours
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </article>
      </div>
    </>
  )
}
