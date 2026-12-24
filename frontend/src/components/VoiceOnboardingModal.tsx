import { useState } from 'react'
import { motion, AnimatePresence, MotionConfig } from 'framer-motion'
import { reducedMotion } from '../lib/motion'
import { X, Plus, Trash, Check } from '@phosphor-icons/react'
import { voiceApi, VoiceProfile } from '../lib/api'

interface Props {
  onComplete: (profile: VoiceProfile) => void
  onSkip: () => void
}

type Step = 'welcome' | 'features' | 'voice-intro' | 'samples' | 'analyzing' | 'result'

const PLACEHOLDER_SAMPLES = [
  'Paste a few sentences or paragraphs you\'ve written. An email, a social post, a message to a colleague. Anything that sounds like you.',
  'Add another piece of your writing here. The more varied the samples, the better ToneSwap learns your style.',
  'One more sample if you have it. Try something from a different context.',
]

const TRAIT_LABELS: Record<string, string> = {
  formality: 'Formality',
  sentence_rhythm: 'Sentence rhythm',
  vocabulary: 'Vocabulary',
  structure: 'Structure',
}

const FEATURES = [
  { title: 'Fix any email', desc: 'Paste a draft and pick Polish, Friendlier, Formal or Shorter. The changes show as tracked edits you can copy.' },
  { title: 'Tell the agent what you need', desc: 'Add a line like "say no politely" and the rewrite follows it, using only what your draft says.' },
  { title: 'It learns your voice', desc: 'Rewrites can add to your voice profile, so each one sounds a little more like you.' },
]

const MODAL_CLASS = 'relative z-10 w-full bg-surface border border-bdr rounded-[4px] shadow-xl shadow-black/40 max-h-[90vh] overflow-y-auto'

export default function VoiceOnboardingModal({ onComplete, onSkip }: Props) {
  const [step, setStep] = useState<Step>('welcome')
  const [samples, setSamples] = useState<string[]>(['', ''])
  const [error, setError] = useState('')
  const [profile, setProfile] = useState<VoiceProfile | null>(null)

  const addSample = () => {
    if (samples.length < 5) setSamples(s => [...s, ''])
  }

  const updateSample = (i: number, val: string) => {
    setSamples(s => s.map((v, idx) => (idx === i ? val : v)))
  }

  const removeSample = (i: number) => {
    setSamples(s => s.filter((_, idx) => idx !== i))
  }

  const handleSubmit = async () => {
    setError('')
    const filled = samples.filter(s => s.trim().length > 0)
    if (filled.length < 2) {
      setError('Please add at least 2 writing samples.')
      return
    }
    const tooShort = filled.find(s => s.trim().split(/\s+/).length < 15)
    if (tooShort) {
      setError('Each sample should be at least 15 words. Give ToneSwap enough to learn from.')
      return
    }
    setStep('analyzing')
    try {
      const result = await voiceApi.submitOnboarding(filled)
      setProfile(result)
      setStep('result')
    } catch {
      setStep('samples')
      setError('Something went wrong. Please try again.')
    }
  }

  const handleSkip = async () => {
    try {
      await voiceApi.skipOnboarding()
    } catch {
      // best-effort
    }
    onSkip()
  }

  const canDismiss = step !== 'analyzing'

  const tourSteps: Step[] = ['welcome', 'features', 'voice-intro']
  const tourIndex = tourSteps.indexOf(step)
  const showDots = tourIndex >= 0

  return (
    <MotionConfig reducedMotion={reducedMotion}>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="absolute inset-0 bg-black/70 backdrop-blur-sm"
          onClick={canDismiss ? handleSkip : undefined}
        />

        <AnimatePresence mode="wait">
          {/* Step 1: Welcome */}
          {step === 'welcome' && (
            <motion.div
              key="welcome"
              initial={{ opacity: 0, y: 16, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.97 }}
              transition={{ duration: 0.25 }}
              className={`${MODAL_CLASS} max-w-lg p-5 sm:p-8`}
            >
              <button onClick={handleSkip} className="absolute top-3 right-3 sm:top-4 sm:right-4 text-muted hover:text-txt transition-colors">
                <X size={16} weight="thin" />
              </button>

              <div className="text-center mb-5 sm:mb-6">
                <p className="font-sans text-caption text-muted mb-3">Welcome to</p>
                <h2 className="font-semibold text-2xl sm:text-3xl text-txt mb-2">
                  Tone<span className="font-semibold text-txt">Swap</span>
                </h2>
                <p className="font-sans text-small text-muted leading-[1.7] max-w-sm mx-auto">
                  AI that writes like <span className="text-txt">you</span>, not for you.
                  Rewrite any draft and keep your voice in every word.
                </p>
              </div>

              <div className="flex flex-col gap-2.5">
                <button
                  onClick={() => setStep('features')}
                  className="w-full bg-txt text-bg font-sans text-sm font-medium py-3 rounded-sm hover:bg-txt/85 transition-colors"
                >
                  Show me what you can do &rarr;
                </button>
                <button
                  onClick={handleSkip}
                  className="font-sans text-caption text-muted hover:text-muted hover:underline transition-colors py-1"
                >
                  Skip, I'll explore on my own
                </button>
              </div>

              {showDots && <ProgressDots current={tourIndex} total={tourSteps.length} />}
            </motion.div>
          )}

          {/* Step 2: Feature highlights */}
          {step === 'features' && (
            <motion.div
              key="features"
              initial={{ opacity: 0, y: 16, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.97 }}
              transition={{ duration: 0.25 }}
              className={`${MODAL_CLASS} max-w-lg p-5 sm:p-7`}
            >
              <button onClick={handleSkip} className="absolute top-3 right-3 sm:top-4 sm:right-4 text-muted hover:text-txt transition-colors">
                <X size={16} weight="thin" />
              </button>

              <h2 className="font-semibold text-title text-txt mb-1">Here's what you can do</h2>
              <p className="font-sans text-caption text-muted mb-5">Three tools, one workspace.</p>

              <div className="mb-6">
                {FEATURES.map((f, i) => (
                  <div key={f.title} className={`flex gap-4 py-4 ${i < FEATURES.length - 1 ? 'border-b border-bdr' : ''}`}>
                    <span className="font-sans text-sm text-txt flex-shrink-0 w-6 pt-0.5">{String(i + 1).padStart(2, '0')}</span>
                    <div>
                      <p className="font-semibold text-base text-txt mb-1">{f.title}</p>
                      <p className="font-sans text-small text-muted leading-[1.7]">{f.desc}</p>
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex flex-col gap-2.5">
                <button
                  onClick={() => setStep('voice-intro')}
                  className="w-full bg-txt text-bg font-sans text-sm font-medium py-3 rounded-sm hover:bg-txt/85 transition-colors"
                >
                  Next &rarr;
                </button>
                <button
                  onClick={handleSkip}
                  className="font-sans text-caption text-muted hover:text-muted hover:underline transition-colors py-1"
                >
                  Skip, I'll explore on my own
                </button>
              </div>

              {showDots && <ProgressDots current={tourIndex} total={tourSteps.length} />}
            </motion.div>
          )}

          {/* Step 3: Voice intro */}
          {step === 'voice-intro' && (
            <motion.div
              key="voice-intro"
              initial={{ opacity: 0, y: 16, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.97 }}
              transition={{ duration: 0.25 }}
              className={`${MODAL_CLASS} max-w-lg p-5 sm:p-8`}
            >
              <button onClick={handleSkip} className="absolute top-3 right-3 sm:top-4 sm:right-4 text-muted hover:text-txt transition-colors">
                <X size={16} weight="thin" />
              </button>

              <p className="font-sans text-caption text-txt mb-3">Voice matching</p>
              <h2 className="font-semibold text-title text-txt mb-1">The secret: your voice</h2>
              <p className="font-sans text-caption text-muted mb-5">This is what makes ToneSwap different.</p>

              <p className="font-sans text-small text-muted leading-[1.7] mb-5">
                Most AI tools sound generic. ToneSwap learns how <span className="text-txt">you</span> actually write,
                so every rewrite sounds like it came from you.
              </p>

              <div className="mb-6">
                {[
                  'Paste a few writing samples (emails, posts, messages)',
                  'We analyze your patterns in seconds',
                  'Everything you create matches your voice',
                ].map((item, i) => (
                  <div key={i} className={`flex gap-4 py-3 ${i < 2 ? 'border-b border-bdr' : ''}`}>
                    <span className="font-sans text-sm text-txt flex-shrink-0 w-6">{String(i + 1).padStart(2, '0')}</span>
                    <span className="font-sans text-small text-muted">{item}</span>
                  </div>
                ))}
              </div>

              <div className="flex flex-col gap-2.5">
                <button
                  onClick={() => setStep('samples')}
                  className="w-full bg-txt text-bg font-sans text-sm font-medium py-3 rounded-sm hover:bg-txt/85 transition-colors"
                >
                  Set up my voice &rarr;
                </button>
                <button
                  onClick={handleSkip}
                  className="font-sans text-caption text-muted hover:text-muted hover:underline transition-colors py-1"
                >
                  I'll do this later
                </button>
              </div>

              {showDots && <ProgressDots current={tourIndex} total={tourSteps.length} />}
            </motion.div>
          )}

          {/* Step 4: Paste samples */}
          {step === 'samples' && (
            <motion.div
              key="samples"
              initial={{ opacity: 0, y: 16, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.97 }}
              transition={{ duration: 0.25 }}
              className={`${MODAL_CLASS} max-w-lg p-5 sm:p-6`}
            >
              <div className="flex items-center justify-between mb-5">
                <h2 className="font-semibold text-title text-txt">Paste your writing</h2>
                <button onClick={handleSkip} className="text-muted hover:text-txt transition-colors">
                  <X size={16} weight="thin" />
                </button>
              </div>

              <p className="font-sans text-caption text-muted leading-[1.7] mb-4">
                Add 2-5 samples from emails, posts, or anything you've written. The more you add, the better the match.
              </p>

              <div className="space-y-3 mb-4">
                {samples.map((val, i) => (
                  <div key={i} className="relative">
                    <textarea
                      value={val}
                      onChange={e => updateSample(i, e.target.value)}
                      placeholder={PLACEHOLDER_SAMPLES[i] ?? 'Add another writing sample...'}
                      rows={3}
                      className="w-full bg-bg border border-bdr border-t-2 border-t-muted px-3.5 py-3 font-sans text-sm text-txt/80 placeholder-muted resize-none focus:outline-none focus:border-txt/40 transition pr-8"
                    />
                    {samples.length > 2 && (
                      <button
                        onClick={() => removeSample(i)}
                        className="absolute top-3 right-3 text-muted hover:text-txt transition-colors"
                      >
                        <Trash size={14} weight="thin" />
                      </button>
                    )}
                  </div>
                ))}
              </div>

              {samples.length < 5 && (
                <button
                  onClick={addSample}
                  className="flex items-center gap-1.5 font-sans text-caption text-txt hover:text-txt/80 transition-colors mb-5"
                >
                  <Plus size={14} weight="thin" />
                  Add another sample
                </button>
              )}

              {error && (
                <p className="font-sans text-caption text-red-400 mb-4">{error}</p>
              )}

              <div className="flex flex-col gap-2">
                <button onClick={handleSubmit} className="w-full bg-txt text-bg font-sans text-sm font-medium py-3 rounded-sm hover:bg-txt/85 transition-colors">
                  Analyze my voice &rarr;
                </button>
                <button onClick={handleSkip} className="font-sans text-caption text-muted hover:text-muted hover:underline transition-colors py-1">
                  I'll do this later
                </button>
              </div>
            </motion.div>
          )}

          {/* Step 5: Analyzing */}
          {step === 'analyzing' && (
            <motion.div
              key="analyzing"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className={`${MODAL_CLASS} max-w-sm p-5 sm:p-8 text-center`}
            >
              <div className="w-12 h-12 bg-txt/10 flex items-center justify-center mx-auto mb-5">
                <motion.div
                  animate={{ rotate: 360 }}
                  transition={{ duration: 1.5, repeat: Infinity, ease: 'linear' }}
                  className="w-6 h-6 border-2 border-txt/30 border-t-txt rounded-full"
                />
              </div>
              <h2 className="font-semibold text-base text-txt mb-2">Analyzing your writing...</h2>
              <p className="font-sans text-caption text-muted">Identifying your voice patterns</p>
            </motion.div>
          )}

          {/* Step 6: Result */}
          {step === 'result' && profile && (
            <motion.div
              key="result"
              initial={{ opacity: 0, y: 16, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.25 }}
              className={`${MODAL_CLASS} max-w-lg p-5 sm:p-7`}
            >
              <div className="flex items-center gap-3 mb-5">
                <Check size={20} weight="thin" className="text-emerald-400 flex-shrink-0" />
                <div>
                  <h2 className="font-semibold text-base text-txt">Your voice profile</h2>
                  <p className="font-sans text-caption text-emerald-400">ToneSwap now writes like you</p>
                </div>
              </div>

              <p className="font-sans text-small text-muted leading-[1.7] mb-5 border-l-[3px] border-l-txt pl-4 italic">"{profile.summary}"</p>

              <div className="mb-6">
                {(['formality', 'sentence_rhythm', 'vocabulary', 'structure'] as const).map((key, i, arr) => (
                  <div key={key} className={`flex items-start gap-3 py-3 ${i < arr.length - 1 ? 'border-b border-bdr' : ''}`}>
                    <span className="font-sans text-caption text-muted w-28 flex-shrink-0 pt-0.5">{TRAIT_LABELS[key]}</span>
                    <span className="font-sans text-caption text-muted">{profile[key]}</span>
                  </div>
                ))}
              </div>

              <button
                onClick={() => onComplete(profile)}
                className="w-full bg-txt text-bg font-sans text-sm font-medium py-3 rounded-sm hover:bg-txt/85 transition-colors"
              >
                Start writing &rarr;
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </MotionConfig>
  )
}

function ProgressDots({ current, total }: { current: number; total: number }) {
  return (
    <div className="flex items-center justify-center gap-1.5 mt-5">
      {Array.from({ length: total }).map((_, i) => (
        <div
          key={i}
          className={`w-1.5 h-1.5 rounded-full transition-colors duration-200 ${
            i === current ? 'bg-txt' : 'bg-bdr'
          }`}
        />
      ))}
    </div>
  )
}
