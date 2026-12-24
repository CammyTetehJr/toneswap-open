import { useState, useEffect } from 'react'
import { Helmet } from 'react-helmet-async'
import { useNavigate } from 'react-router-dom'
import Footer from '../components/Footer'
import { creditsApi, statsApi } from '../lib/api'
import { useAuth } from '../context/AuthContext'
import { analytics } from '../lib/analytics'
import toast from 'react-hot-toast'
import { isPaying, trialDaysLeft, FREE_WORD_LIMIT, PRO_WORD_LIMIT } from '../lib/plan'
import { Button, ButtonLink } from '../components/ui/Button'
import SegmentedControl from '../components/ui/SegmentedControl'
import Redline, { type RedlinePart } from '../components/ui/Redline'
import FaqSchema from '../components/FaqSchema'
import { SITE_URL } from '../lib/site'

type Plan = 'monthly' | 'annual'

const PRO_WORDS = PRO_WORD_LIMIT.toLocaleString('en-US')

const FREE_FEATURES = [
  '5 rewrites a day',
  `Up to ${FREE_WORD_LIMIT} words per rewrite`,
  'Polish, Friendlier, Formal and Shorter, with your own instructions',
  'A voice match score on every rewrite',
]

const PRO_FEATURES = [
  '100 rewrites a day',
  `Up to ${PRO_WORDS} words per rewrite`,
  'Our strongest model on every rewrite',
  'The academic styles on the essay rewriter',
  'Up to 3 voice profiles, for work, personal and anything else',
]

// One email, before and after.
const EXAMPLE: RedlinePart[] = [
  'Hi Dana, ',
  { del: "I'm so sorry to bother you again, but I just wanted to check in and see if there were any updates on the role." },
  ' ',
  { ins: "I'm following up on the product designer role I interviewed for last Tuesday." },
  ' ',
  { del: 'I totally understand if you are busy!' },
  ' ',
  { ins: 'Is there anything else you need from me to make a decision?' },
  ' ',
  { del: 'Thanks so much in advance!!' },
  ' ',
  { ins: 'Thanks, Sam' },
]

// Same rounding as UpgradeModal.
function roundDown(n: number): string {
  if (n < 50) return ''
  if (n < 100) return `${Math.floor(n / 10) * 10}+`
  if (n < 1000) return `${Math.floor(n / 100) * 100}+`
  return `${(n / 1000).toFixed(1).replace(/\.0$/, '')}k+`
}

const FAQS = [
  { q: 'What happens when the trial ends?', a: 'Your account moves to Free on its own. Nothing is charged, because we never asked for a card. Your history and voice profile stay where they are.' },
  { q: 'What does the trial include?', a: 'Every Pro feature, with up to 30 rewrites a day. Subscribing raises that to 100 rewrites a day.' },
  { q: 'Can I use ToneSwap for free?', a: `Yes. Free gives you 5 rewrites a day on up to ${FREE_WORD_LIMIT} words, with no time limit.` },
  { q: 'What do I get with Pro?', a: `100 rewrites a day, up to ${PRO_WORDS} words each, our strongest model, the academic styles on the essay rewriter, and up to 3 voice profiles.` },
  { q: 'Can I cancel?', a: 'Yes, any time, from Manage billing in your account menu. Pro stays on until the end of the period you paid for. If Pro is not right for you in the first 7 days, email us for a full refund.' },
]

export default function Pricing() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [plan, setPlan] = useState<Plan>('annual')
  const [loading, setLoading] = useState(false)
  const [userCount, setUserCount] = useState('')

  // The trial does not count: a trial user must still be able to check out.
  const isProUser = isPaying(user)
  const trialLeft = trialDaysLeft(user)

  useEffect(() => {
    statsApi.get().then(s => {
      const label = roundDown(s.users)
      if (label) setUserCount(label)
    }).catch(() => {})
  }, [])

  const handleSubscribe = async () => {
    // Fire before the auth guard so signed-out clicks are counted too.
    analytics.upgradeClicked(plan, 'pricing', !!user)
    if (!user) { navigate(`/auth?mode=signup&next=checkout&plan=${plan}`); return }
    setLoading(true)
    try {
      const { checkout_url } = await creditsApi.subscribe(plan)
      analytics.checkoutStarted(plan, 'pricing')
      window.location.href = checkout_url
    } catch (e) {
      analytics.checkoutFailed(plan, 'pricing', e instanceof Error ? e.message : 'unknown')
      toast.error('Could not start checkout')
    } finally {
      setLoading(false)
    }
  }

  const price = plan === 'monthly' ? '$9.99' : '$6.58'
  const billing = plan === 'monthly' ? 'a month, billed monthly' : 'a month, billed $79 once a year'
  const subscribeLabel = loading ? 'Opening checkout...' : plan === 'monthly' ? 'Subscribe for $9.99 a month' : 'Subscribe for $79 a year'

  return (
    <div className="min-h-screen">
      <Helmet>
        <title>AI Writing Tool Pricing | Free + Pro Plans | ToneSwap</title>
        <meta name="description" content="ToneSwap pricing. Every new account gets 14 days of Pro free, no card needed. Then stay on Free with 5 rewrites a day, or go Pro for 100 rewrites a day, the academic styles and our strongest model." />
        <link rel="canonical" href={`${SITE_URL}/pricing`} />
      </Helmet>

      <main className="px-4 sm:px-8 pt-28 sm:pt-36 pb-16">
        <div className="max-w-5xl mx-auto">
          <header className="max-w-2xl">
            <h1 className="text-heading sm:text-display font-semibold text-txt">
              Pro is free for your first 14 days.
            </h1>
            <p className="mt-4 text-body text-muted">
              Then $9.99 a month, or $79 a year. You don't need a card to start, and you can stay on Free for as long as you like.
            </p>
          </header>

          <div className="mt-10">
            <SegmentedControl<Plan>
              label="Billing period"
              value={plan}
              onChange={setPlan}
              options={[
                { value: 'monthly', label: 'Monthly' },
                { value: 'annual', label: 'Yearly', hint: 'Save $40' },
              ]}
            />
          </div>

          <div className="mt-6 grid gap-4 md:grid-cols-[2fr_3fr]">
            {/* Pro first in the source and on mobile. */}
            <section aria-labelledby="plan-pro" className="md:order-2 rounded-lg border border-bdr-strong bg-surface p-6 sm:p-8">
              <h2 id="plan-pro" className="text-title font-semibold text-txt">Pro</h2>
              <p className="mt-1 text-small text-muted">For people who write email all day.</p>
              <p className="mt-6 flex items-baseline gap-2">
                <span className="text-display font-semibold text-txt">{price}</span>
                <span className="text-small text-muted">{billing}</span>
              </p>

              <div className="mt-6">
                {isProUser ? (
                  <p className="text-small font-medium text-txt">This is your plan.</p>
                ) : !user ? (
                  <>
                    <ButtonLink to="/auth?mode=signup" size="lg" className="w-full sm:w-auto">Start your free trial</ButtonLink>
                    <p className="mt-3 text-small text-muted">
                      14 days of Pro, up to 30 rewrites a day, then Free unless you subscribe.{' '}
                      <button type="button" onClick={handleSubscribe} className="text-txt underline underline-offset-4 hover:text-txt/80">
                        Subscribe now instead
                      </button>
                    </p>
                  </>
                ) : (
                  <>
                    {trialLeft > 0 && (
                      <p className="mb-3 text-small text-txt">
                        Your trial has {trialLeft} day{trialLeft === 1 ? '' : 's'} left. Subscribe to keep Pro after it ends.
                      </p>
                    )}
                    <Button size="lg" onClick={handleSubscribe} disabled={loading} className="w-full sm:w-auto">
                      {subscribeLabel}
                    </Button>
                  </>
                )}
                {!isProUser && (
                  <p className="mt-3 text-caption text-muted">
                    Cancel anytime. Full refund in the first 7 days.
                    {/* Fetched after render (the prerender has no count), so it fades in. */}
                    {userCount && <span className="animate-overlay-in"> Used by {userCount} writers.</span>}
                  </p>
                )}
              </div>

              <ul className="mt-8 space-y-3 border-t border-bdr pt-6">
                {PRO_FEATURES.map(f => (
                  <li key={f} className="flex gap-3 text-small text-txt">
                    <span aria-hidden className="mt-2 h-1 w-1 flex-none rounded-full bg-txt" />
                    {f}
                  </li>
                ))}
              </ul>
            </section>

            <section aria-labelledby="plan-free" className="md:order-1 py-6 sm:py-8 md:pr-4">
              <h2 id="plan-free" className="text-title font-semibold text-txt">Free</h2>
              <p className="mt-1 text-small text-muted">For an email now and then.</p>
              <p className="mt-6 flex items-baseline gap-2">
                <span className="text-display font-semibold text-txt">$0</span>
                <span className="text-small text-muted">for as long as you like</span>
              </p>
              <div className="mt-6">
                {!user ? (
                  <ButtonLink to="/auth?mode=signup" variant="secondary" size="lg" className="w-full sm:w-auto">Create a free account</ButtonLink>
                ) : (
                  <p className="text-small text-muted">{isProUser ? 'Included in Pro.' : trialLeft > 0 ? 'Your plan after the trial.' : 'This is your plan.'}</p>
                )}
              </div>
              <ul className="mt-8 space-y-3 border-t border-bdr pt-6">
                {FREE_FEATURES.map(f => (
                  <li key={f} className="flex gap-3 text-small text-txt/80">
                    <span aria-hidden className="mt-2 h-1 w-1 flex-none rounded-full bg-muted" />
                    {f}
                  </li>
                ))}
              </ul>
            </section>
          </div>

          <section aria-labelledby="example" className="mt-20 grid gap-6 md:grid-cols-[2fr_3fr]">
            <div>
              <h2 id="example" className="text-title font-semibold text-txt">The same email, before you hit Send</h2>
              <p className="mt-2 text-small text-muted">
                A real follow-up, rewritten with Formal. The apology and the filler go, the ask stays.
              </p>
            </div>
            <div className="rounded-lg border border-bdr p-6 sm:p-8">
              <Redline parts={EXAMPLE} className="text-body text-txt/80 max-w-prose" />
            </div>
          </section>

          <section aria-labelledby="faq" className="mt-20 grid gap-6 md:grid-cols-[2fr_3fr]">
            <h2 id="faq" className="text-title font-semibold text-txt">Questions</h2>
            <dl className="divide-y divide-bdr border-y border-bdr">
              <FaqSchema faqs={FAQS} />
              {FAQS.map(faq => (
                <div key={faq.q} className="py-5">
                  <dt className="text-body font-medium text-txt">{faq.q}</dt>
                  <dd className="mt-2 text-small text-muted max-w-prose">{faq.a}</dd>
                </div>
              ))}
            </dl>
          </section>
        </div>
      </main>

      <Footer />
    </div>
  )
}
