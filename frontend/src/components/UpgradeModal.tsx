import { useState, useEffect } from 'react'
import { X } from '@phosphor-icons/react'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { statsApi, creditsApi } from '../lib/api'
import { analytics, type UpgradeTrigger } from '../lib/analytics'
import toast from 'react-hot-toast'
import { PRO_TONE_LABELS } from '../lib/tones'
import { isPaying, PRO_WORD_LIMIT } from '../lib/plan'
import { Button, buttonClass } from './ui/Button'

interface Props {
  reason: UpgradeTrigger | null
  onClose: () => void
  voiceSampleCount?: number
}

const FREE_ACTIONS = 'Polish, Friendlier, Formal, Shorter and Essay paragraph'

// "A, B and C"
function listJoin(items: string[]): string {
  return items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`
}

function roundDown(n: number): string {
  if (n < 50) return ''
  if (n < 100) return `${Math.floor(n / 10) * 10}+`
  if (n < 1000) return `${Math.floor(n / 100) * 100}+`
  return `${(n / 1000).toFixed(1).replace(/\.0$/, '')}k+`
}

export default function UpgradeModal({ reason, onClose, voiceSampleCount = 0 }: Props) {
  const { user } = useAuth()
  // A guest who clicks a Pro style gets a pitch about those styles.
  const isGuestLimit = reason === 'guest_limit' || (!user && reason !== 'pro_feature')
  const isProFeature = reason === 'pro_feature'
  // Trial users at the cap still see the offer: subscribing raises it.
  const isPro = isPaying(user)
  const [userCount, setUserCount] = useState('')
  const [checkoutLoading, setCheckoutLoading] = useState(false)

  useEffect(() => {
    if (reason) {
      statsApi.get().then(s => {
        const label = roundDown(s.users)
        if (label) setUserCount(label)
      }).catch(() => {})
    }
  }, [reason])

  async function handleGoPro() {
    if (!reason) return
    analytics.upgradePromptClicked(reason)
    analytics.upgradeClicked('monthly', 'upgrade_modal', !!user)
    setCheckoutLoading(true)
    try {
      const { checkout_url } = await creditsApi.subscribe('monthly')
      analytics.checkoutStarted('monthly', 'upgrade_modal')
      window.location.href = checkout_url
    } catch (e) {
      analytics.checkoutFailed('monthly', 'upgrade_modal', e instanceof Error ? e.message : 'unknown')
      toast.error('Could not start checkout. Please try again.')
      setCheckoutLoading(false)
    }
  }

  const goProLabel = checkoutLoading ? 'Opening checkout...' : 'Go Pro, $9.99 a month'

  return (
    // CSS, not Framer Motion, to keep Framer out of the first-load bundle.
    <>
      {reason && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 animate-overlay-in"
          onClick={onClose}
        >
          <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" />

          <div
            role="dialog"
            aria-modal="true"
            className="animate-modal-in relative w-full max-w-md rounded-lg border border-bdr-strong bg-surface p-6 sm:p-8 shadow-[0_30px_90px_-20px_rgb(0_0_0/0.7)]"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={onClose}
              className="absolute top-3 right-3 flex h-9 w-9 items-center justify-center rounded-md text-muted hover:text-txt hover:bg-surface-hover transition-colors"
              aria-label="Close"
            >
              <X size={16} />
            </button>

            {isGuestLimit ? (
              <div>
                <h2 className="pr-8 text-title font-semibold text-txt">Create a free account</h2>
                <p className="mt-2 text-small text-muted">
                  Get <strong className="font-medium text-txt">14 days of Pro free</strong>, then 5 free rewrites every day, plus your own voice profile. No credit card needed.
                </p>
                <div className="mt-6 flex flex-col gap-3">
                  <Link to="/auth?mode=signup" onClick={onClose} className={buttonClass('primary', 'lg', 'w-full')}>
                    Sign up free
                  </Link>
                  <p className="text-center text-small text-muted">
                    Already have an account? <Link to="/auth" onClick={onClose} className="font-medium text-txt underline-offset-4 hover:underline">Sign in</Link>
                  </p>
                </div>
                {userCount && <p className="mt-4 text-center text-caption text-muted">Joined by {userCount} writers</p>}
              </div>
            ) : isProFeature && !user ? (
              // Signing up unlocks every style for 14 days, so offer that, not paid plans.
              <div>
                <h2 className="pr-8 text-title font-semibold text-txt">Try every style free for 14&nbsp;days</h2>
                <p className="mt-2 text-small text-muted">
                  {listJoin(PRO_TONE_LABELS)} are Pro styles. Create a free account and you get <strong className="font-medium text-txt">14 days of Pro</strong>, with every style and a voice profile that makes each rewrite sound like you. No credit card needed.
                </p>
                <div className="mt-6 flex flex-col gap-3">
                  <Link
                    to="/auth?mode=signup"
                    onClick={() => { analytics.upgradePromptClicked('pro_feature'); onClose() }}
                    className={buttonClass('primary', 'lg', 'w-full')}
                  >
                    Sign up free
                  </Link>
                  <p className="text-center text-small text-muted">
                    Already have an account? <Link to="/auth" onClick={onClose} className="font-medium text-txt underline-offset-4 hover:underline">Sign in</Link>
                  </p>
                </div>
                <p className="mt-4 text-center text-caption text-muted">{FREE_ACTIONS} stay free, no account needed.</p>
              </div>
            ) : isProFeature ? (
              <div>
                <h2 className="pr-8 text-title font-semibold text-txt">This style comes with Pro</h2>
                <p className="mt-2 text-small text-muted">
                  {FREE_ACTIONS} are free. Pro unlocks <strong className="font-medium text-txt">the academic styles</strong> on the essay rewriter ({listJoin(PRO_TONE_LABELS)}), plus a voice profile that makes every rewrite sound like you.
                </p>
                <ul className="mt-5 space-y-2.5 border-t border-bdr pt-5">
                  {['Every academic style on the essay rewriter', 'A voice profile that learns how you write', `Up to ${PRO_WORD_LIMIT.toLocaleString('en-US')} words per rewrite`, '100 rewrites a day'].map(f => (
                    <li key={f} className="flex gap-3 text-small text-txt">
                      <span aria-hidden className="mt-2 h-1 w-1 flex-none rounded-full bg-txt" />{f}
                    </li>
                  ))}
                </ul>
                <div className="mt-6">
                  <Button size="lg" onClick={handleGoPro} disabled={checkoutLoading} className="w-full">{goProLabel}</Button>
                  <p className="mt-3 text-center text-caption text-muted">Cancel anytime.</p>
                </div>
              </div>
            ) : isPro ? (
              <div>
                <h2 className="pr-8 text-title font-semibold text-txt">You've used today's rewrites</h2>
                <p className="mt-2 text-small text-muted">Your daily rewrites reset at midnight UTC.</p>
              </div>
            ) : (
              <div>
                <h2 className="pr-8 text-title font-semibold text-txt">
                  {voiceSampleCount > 0
                    ? 'Make every rewrite sound like you'
                    : "You've used today's rewrites"}
                </h2>
                <p className="mt-2 text-small text-muted">
                  {voiceSampleCount > 0
                    ? `You have ${voiceSampleCount} voice sample${voiceSampleCount !== 1 ? 's' : ''}. Go Pro and ToneSwap uses your voice on every rewrite. 100 rewrites a day, getting sharper over time.`
                    : 'Go Pro for 100 rewrites a day, the academic styles, and an agent that learns exactly how you write.'}
                </p>
                <div className="mt-6">
                  <Button size="lg" onClick={handleGoPro} disabled={checkoutLoading} className="w-full">{goProLabel}</Button>
                  <p className="mt-3 text-center text-caption text-muted">Free rewrites reset at midnight UTC. Cancel anytime.</p>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  )
}
