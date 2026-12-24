import { useState } from 'react'
import { Link } from 'react-router-dom'
import toast from 'react-hot-toast'
import { Helmet } from 'react-helmet-async'
import { authApi } from '../lib/api'
import AuthCard from '../components/ui/AuthCard'
import { Button, ButtonLink } from '../components/ui/Button'
import { Field, inputClass } from '../components/ui/Field'

export default function ForgotPassword() {
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)
  const [sent, setSent] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!email) return
    setLoading(true)
    try {
      await authApi.forgotPassword(email)
      setSent(true)
    } catch {
      toast.error('Something went wrong. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <>
      <Helmet>
        <title>Forgot Password - ToneSwap</title>
        <meta name="robots" content="noindex" />
      </Helmet>

      <AuthCard>
        {sent ? (
          <div>
            <h1 className="text-title font-semibold text-txt">Check your email</h1>
            <p className="mt-2 text-small text-muted">
              If an account exists for <span className="text-txt">{email}</span>, we sent a reset link. Check your inbox and your spam folder.
            </p>
            <ButtonLink to="/auth" variant="secondary" className="mt-6 w-full">Back to sign in</ButtonLink>
          </div>
        ) : (
          <>
            <h1 className="text-title font-semibold text-txt">Forgot your password?</h1>
            <p className="mt-2 text-small text-muted">Enter your email and we'll send you a reset link.</p>

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <Field label="Email" htmlFor="forgot-email">
                <input
                  id="forgot-email"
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
              <Button type="submit" size="lg" disabled={loading} className="w-full">
                {loading ? 'Sending...' : 'Send reset link'}
              </Button>
            </form>

            <p className="mt-5 text-center text-small">
              <Link to="/auth" className="text-muted hover:text-txt transition-colors">Back to sign in</Link>
            </p>
          </>
        )}
      </AuthCard>
    </>
  )
}
