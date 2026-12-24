import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Eye, EyeSlash } from '@phosphor-icons/react'
import toast from 'react-hot-toast'
import { Helmet } from 'react-helmet-async'
import { authApi } from '../lib/api'
import AuthCard from '../components/ui/AuthCard'
import { Button } from '../components/ui/Button'
import { Field, inputClass } from '../components/ui/Field'

export default function ResetPassword() {
  const [params] = useSearchParams()
  const token = params.get('token') ?? ''
  const navigate = useNavigate()
  const [password, setPassword] = useState('')
  const [showPass, setShowPass] = useState(false)
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (password.length < 8) {
      toast.error('Password must be at least 8 characters')
      return
    }
    setLoading(true)
    try {
      await authApi.resetPassword(token, password)
      toast.success('Password updated. Please sign in.')
      navigate('/auth')
    } catch (err: unknown) {
      const e = err as { message?: string }
      toast.error(e.message ?? 'This reset link is invalid or has expired.')
    } finally {
      setLoading(false)
    }
  }

  if (!token) {
    return (
      <AuthCard>
        <h1 className="text-title font-semibold text-txt">This reset link is invalid</h1>
        <p className="mt-2 text-small text-muted">It may have expired or already been used.</p>
        <Link to="/forgot-password" className="mt-6 inline-flex text-small font-medium text-txt underline underline-offset-4">
          Request a new one
        </Link>
      </AuthCard>
    )
  }

  return (
    <>
      <Helmet>
        <title>Reset Password - ToneSwap</title>
        <meta name="robots" content="noindex" />
      </Helmet>

      <AuthCard>
        <h1 className="text-title font-semibold text-txt">Choose a new password</h1>
        <p className="mt-2 text-small text-muted">Use at least 8 characters.</p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <Field label="New password" htmlFor="reset-password">
            <div className="relative">
              <input
                id="reset-password"
                type={showPass ? 'text' : 'password'}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 8 characters"
                className={`${inputClass} pr-11`}
                autoComplete="new-password"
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
          <Button type="submit" size="lg" disabled={loading} className="w-full">
            {loading ? 'Updating...' : 'Update password'}
          </Button>
        </form>
      </AuthCard>
    </>
  )
}
