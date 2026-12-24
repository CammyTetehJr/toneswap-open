import { useState, useEffect, useRef } from 'react'
import { Helmet } from 'react-helmet-async'
import { useNavigate, useSearchParams, Link } from 'react-router-dom'
import { Eye, EyeSlash } from '@phosphor-icons/react'
import toast from 'react-hot-toast'
import { GoogleLogin } from '@react-oauth/google'
import { authApi, creditsApi } from '../lib/api'
import { useAuth } from '../context/AuthContext'
import { useTheme } from '../context/ThemeContext'
import { analytics } from '../lib/analytics'
import { isPaying } from '../lib/plan'
import Logo from '../components/ui/Logo'
import { Button } from '../components/ui/Button'
import { Field, inputClass } from '../components/ui/Field'

// What signing up switches on.
const AGENT_STEPS = [
  { label: 'Reads your draft', detail: "Who it's for and what you're asking" },
  { label: 'Makes a plan', detail: 'What to change and what to keep' },
  { label: 'Rewrites in your voice', detail: 'Learned from emails you have written' },
  { label: 'Checks its work', detail: 'So nothing you meant gets lost' },
]

export default function Auth() {
  const [params] = useSearchParams()
  const [isSignup, setIsSignup] = useState(params.get('mode') === 'signup')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPass, setShowPass] = useState(false)
  const [loading, setLoading] = useState(false)
  const { login, user } = useAuth()
  const { theme } = useTheme()
  const navigate = useNavigate()
  // Set by /pricing when a signed-out visitor clicks Go Pro: checkout continues after auth.
  const nextPlan = params.get('next') === 'checkout' ? params.get('plan') : null
  const checkoutPlan = nextPlan === 'monthly' || nextPlan === 'annual' ? nextPlan : null
  const checkoutRequested = useRef(false)

  useEffect(() => {
    if (!user) return
    if (checkoutPlan && !isPaying(user)) {
      if (checkoutRequested.current) return
      checkoutRequested.current = true
      creditsApi.subscribe(checkoutPlan)
        .then(({ checkout_url }) => {
          analytics.checkoutStarted(checkoutPlan, 'pricing')
          window.location.href = checkout_url
        })
        .catch((e) => {
          analytics.checkoutFailed(checkoutPlan, 'pricing', e instanceof Error ? e.message : 'unknown')
          toast.error('Could not start checkout')
          navigate('/pricing', { replace: true })
        })
      return
    }
    navigate('/dashboard', { replace: true })
  }, [user, navigate, checkoutPlan])

  useEffect(() => {
    setIsSignup(params.get('mode') === 'signup')
  }, [params])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!email || !password) return
    if (isSignup && password.length < 8) {
      toast.error('Password must be at least 8 characters')
      return
    }
    setLoading(true)
    try {
      const res = isSignup
        ? await authApi.signup(email, password)
        : await authApi.login(email, password)
      login(res.token, res.user)
      // isSignup is a safe fallback here: it picked between two endpoints.
      const createdAccount = res.is_new ?? isSignup
      if (createdAccount) {
        window.gtag?.('event', 'sign_up', { method: 'email' })
        analytics.signup('email')
      } else {
        analytics.login('email')
      }
      toast.success(createdAccount ? 'Account created! Welcome to ToneSwap.' : 'Welcome back!')
      // New signups carry justSignedUp so the dashboard focuses the draft.
      if (!checkoutPlan) navigate('/dashboard', createdAccount ? { state: { justSignedUp: true } } : undefined)
    } catch (err: unknown) {
      const e = err as { message?: string }
      toast.error(e.message ?? (isSignup ? 'Could not create account' : 'Invalid email or password'))
    } finally {
      setLoading(false)
    }
  }

  // Early returns must stay below every hook (Rules of Hooks).
  if (user && checkoutPlan) {
    return (
      <div className="min-h-screen flex items-center justify-center pt-14">
        <p className="text-small text-muted">Taking you to checkout...</p>
      </div>
    )
  }
  if (user) return null

  return (
    <div className="min-h-screen pt-14 grid lg:grid-cols-[5fr_6fr]">
      <Helmet>
        <title>{isSignup ? 'Sign Up' : 'Sign In'} | ToneSwap</title>
        <meta name="robots" content="noindex,nofollow" />
      </Helmet>

      {/* Left: what the account switches on (desktop only). */}
      <aside className="relative hidden lg:flex flex-col justify-center overflow-hidden border-r border-bdr bg-surface px-12 xl:px-16">
        <div
          aria-hidden
          className="pointer-events-none absolute -left-40 top-1/4 h-[28rem] w-[28rem] rounded-full blur-3xl"
          style={{ background: 'radial-gradient(circle, rgb(var(--color-live) / 0.16), transparent 70%)' }}
        />
        <div className="relative max-w-md">
          <h1 className="text-display font-semibold text-txt">
            {isSignup ? 'Your email agent, ready in a minute.' : 'Welcome back.'}
          </h1>
          <p className="mt-4 text-body text-muted">
            {isSignup
              ? 'Every new account starts with 14 days of Pro. No card, nothing to cancel.'
              : 'Your voice profile and your rewrites are where you left them.'}
          </p>

          <ol className="mt-10 rounded-lg border border-bdr-strong bg-bg p-5 space-y-4">
            {AGENT_STEPS.map((s, i) => (
              <li key={s.label} className="flex gap-3">
                <span aria-hidden className="mt-[7px] flex h-2.5 w-2.5 flex-none items-center justify-center">
                  {i === AGENT_STEPS.length - 1
                    ? <span className="h-2.5 w-2.5 rounded-full bg-live agent-pulse shadow-[0_0_0_4px_rgb(var(--color-live)/0.18),0_0_12px_rgb(var(--color-live)/0.6)]" />
                    : <span className="h-2 w-2 rounded-full bg-txt" />}
                </span>
                <div>
                  <p className="text-small font-medium text-txt">{s.label}</p>
                  <p className="text-caption text-muted">{s.detail}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </aside>

      {/* Right: the form. */}
      <main className="flex items-center justify-center px-4 py-16 sm:px-8">
        <div className="w-full max-w-sm">
          <Logo markOnly className="lg:hidden mb-6" />
          <h2 className="text-heading font-semibold text-txt">
            {isSignup ? 'Create your account' : 'Sign in'}
          </h2>
          <p className="mt-2 text-small text-muted">
            {checkoutPlan
              ? `${isSignup ? 'Create your account' : 'Sign in'}, then we'll take you straight to checkout for Pro ${checkoutPlan === 'annual' ? 'annual' : 'monthly'}.`
              : isSignup
                ? 'Start with 14 days of Pro free. No card needed.'
                : 'Sign in to your ToneSwap account.'}
          </p>

          {/* Google auth */}
          {import.meta.env.VITE_GOOGLE_CLIENT_ID && (
            <>
              <div className="mt-8 flex justify-center">
                <GoogleLogin
                  onSuccess={async (cred) => {
                    if (!cred.credential) return
                    setLoading(true)
                    try {
                      const res = await authApi.googleAuth(cred.credential)
                      login(res.token, res.user)
                                      // Only the server knows: /auth/google handles signup and login alike.
                      const createdAccount = res.is_new === true
                      if (createdAccount) {
                        window.gtag?.('event', 'sign_up', { method: 'google' })
                        analytics.signup('google')
                      } else {
                        analytics.login('google')
                      }
                      toast.success(createdAccount ? 'Account created! Welcome to ToneSwap.' : 'Welcome back!')
                      if (!checkoutPlan) navigate('/dashboard', createdAccount ? { state: { justSignedUp: true } } : undefined)
                    } catch (err: unknown) {
                      const e = err as { message?: string }
                      toast.error(e.message ?? 'Google sign-in failed')
                    } finally {
                      setLoading(false)
                    }
                  }}
                  onError={() => toast.error('Google sign-in failed')}
                  theme={theme === 'dark' ? 'filled_black' : 'outline'}
                  size="large"
                  text={isSignup ? 'signup_with' : 'signin_with'}
                />
              </div>
              <div className="my-6 flex items-center gap-4">
                <div className="h-px flex-1 bg-bdr" />
                <span className="text-caption text-muted">or with email</span>
                <div className="h-px flex-1 bg-bdr" />
              </div>
            </>
          )}

          <form onSubmit={handleSubmit} className={`space-y-4 ${import.meta.env.VITE_GOOGLE_CLIENT_ID ? '' : 'mt-8'}`}>
            <Field label="Email" htmlFor="auth-email">
              <input
                id="auth-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className={inputClass}
                autoComplete="email"
                autoCapitalize="none"
                autoCorrect="off"
                inputMode="email"
              />
            </Field>

            <Field
              label="Password"
              htmlFor="auth-password"
              hint={!isSignup ? (
                <Link to="/forgot-password" className="text-small text-muted hover:text-txt transition-colors">Forgot password?</Link>
              ) : undefined}
            >
              <div className="relative">
                <input
                  id="auth-password"
                  type={showPass ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={isSignup ? 'At least 8 characters' : 'Your password'}
                  className={`${inputClass} pr-11`}
                  autoComplete={isSignup ? 'new-password' : 'current-password'}
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                />
                <button
                  type="button"
                  onClick={() => setShowPass(!showPass)}
                  aria-label={showPass ? 'Hide password' : 'Show password'}
                  className="absolute right-1 top-1/2 -translate-y-1/2 flex h-9 w-9 items-center justify-center rounded-md text-muted hover:text-txt transition-colors"
                >
                  {showPass ? <EyeSlash className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </Field>

            <Button type="submit" size="lg" disabled={loading} className="w-full !mt-6">
              {loading ? (
                <span className="flex items-center justify-center gap-2">
                  <span className="h-4 w-4 rounded-full border-2 border-current/30 border-t-current animate-spin" />
                  {isSignup ? 'Creating account...' : 'Signing in...'}
                </span>
              ) : (
                isSignup ? 'Create account' : 'Sign in'
              )}
            </Button>
          </form>

          <p className="mt-6 text-center text-small text-muted">
            {isSignup ? 'Already have an account?' : 'No account yet?'}{' '}
            <button onClick={() => setIsSignup(!isSignup)} className="font-medium text-txt underline-offset-4 hover:underline">
              {isSignup ? 'Sign in' : 'Sign up free'}
            </button>
          </p>

        </div>
      </main>
    </div>
  )
}
