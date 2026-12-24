import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Helmet } from 'react-helmet-async'
import toast from 'react-hot-toast'
import { useAuth } from '../context/AuthContext'
import { useTheme } from '../context/ThemeContext'
import { authApi, creditsApi } from '../lib/api'
import { isPaying, onTrial, trialDaysLeft } from '../lib/plan'
import AppShell from '../components/app/AppShell'

// Redirect in an effect, and only once auth has finished loading.
export default function Settings() {
  const { user, isLoading } = useAuth()
  const navigate = useNavigate()
  useEffect(() => {
    if (!isLoading && !user) navigate('/auth', { replace: true })
  }, [user, isLoading, navigate])
  return user ? <SettingsContent /> : null
}

function SettingsContent() {
  const { user, login, logout, refreshUser } = useAuth()
  const { theme, toggleTheme } = useTheme()
  const navigate = useNavigate()
  const [deleting, setDeleting] = useState(false)
  const [confirmText, setConfirmText] = useState('')
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  const [portalLoading, setPortalLoading] = useState(false)
  const [savingVoicePref, setSavingVoicePref] = useState(false)
  const [endingSessions, setEndingSessions] = useState(false)

  // Email change state
  const [showEmailChange, setShowEmailChange] = useState(false)
  const [newEmail, setNewEmail] = useState('')
  const [emailPassword, setEmailPassword] = useState('')
  const [emailChanging, setEmailChanging] = useState(false)
  const [emailChangeMessage, setEmailChangeMessage] = useState('')

  if (!user) return null

  const isSubscriber = isPaying(user)
  const voiceLearningOn = user.voice_learning_enabled !== false

  const setVoiceLearning = async (on: boolean) => {
    if (on === voiceLearningOn || savingVoicePref) return
    setSavingVoicePref(true)
    try {
      await authApi.updatePreferences({ voice_learning_enabled: on })
      await refreshUser()
      toast.success(on ? 'Voice learning turned on' : 'Voice learning turned off')
    } catch {
      toast.error('Could not save that setting')
    } finally {
      setSavingVoicePref(false)
    }
  }
  // Ends every session except this one: the server bumps the token version
  // and hands back a fresh token, so this browser stays signed in.
  const handleLogoutAll = async () => {
    if (endingSessions) return
    setEndingSessions(true)
    try {
      const res = await authApi.logoutAll()
      login(res.token, res.user)
      toast.success('Signed out of all other devices')
    } catch {
      toast.error('Could not sign out other devices. Please try again.')
    } finally {
      setEndingSessions(false)
    }
  }

  const handleDelete = async () => {
    if (confirmText !== 'DELETE') return
    setDeleting(true)
    try {
      await authApi.deleteAccount()
      logout()
      toast.success('Account deleted successfully.')
      navigate('/')
    } catch {
      toast.error('Could not delete account. Please try again.')
      setDeleting(false)
    }
  }

  const handleChangeEmail = async () => {
    if (!newEmail.trim() || !emailPassword) return
    setEmailChanging(true)
    setEmailChangeMessage('')
    try {
      const res = await authApi.changeEmail(newEmail.trim(), emailPassword)
      setEmailChangeMessage(res.message)
      setNewEmail('')
      setEmailPassword('')
      toast.success('Confirmation email sent! Check your new inbox.')
    } catch (err: any) {
      const detail = err?.message ?? 'Could not change email. Check your password and try again.'
      toast.error(detail)
    } finally {
      setEmailChanging(false)
    }
  }

  const handleManageBilling = async () => {
    setPortalLoading(true)
    try {
      const { portal_url } = await creditsApi.portal()
      window.location.href = portal_url
    } catch {
      toast.error('Could not open billing portal.')
      setPortalLoading(false)
    }
  }

  return (
    <AppShell>
      <Helmet>
        <title>Settings | ToneSwap</title>
        <meta name="robots" content="noindex,nofollow" />
      </Helmet>
      <div className="pt-10 pb-12 sm:pb-16 px-6 sm:px-8 max-w-2xl mx-auto">
        <h1
          className="font-semibold text-2xl text-txt mb-8"
        >
          Settings
        </h1>

        {/* Account */}
        <section
          className="mb-8"
        >
          <p className="font-sans text-caption text-muted mb-3">Account</p>
          <div className="border-t border-b border-bdr">
            <div className="flex items-center justify-between py-3 border-b border-bdr">
              <span className="font-sans text-small text-muted">{user.email}</span>
              {!showEmailChange && !emailChangeMessage && (
                <button
                  onClick={() => setShowEmailChange(true)}
                  className="font-sans text-caption text-txt hover:text-txt/80 transition-colors"
                >
                  Change email
                </button>
              )}
            </div>
            {emailChangeMessage && (
              <div className="py-3 border-b border-bdr">
                <p className="font-sans text-caption text-txt leading-[1.7]">{emailChangeMessage}</p>
              </div>
            )}
            {showEmailChange && !emailChangeMessage && (
              <div className="py-3 border-b border-bdr space-y-3">
                <div>
                  <label className="font-sans text-caption text-muted block mb-1.5">New email</label>
                  <input
                    type="email"
                    value={newEmail}
                    onChange={e => setNewEmail(e.target.value)}
                    placeholder="your-new@email.com"
                    className="w-full bg-white dark:bg-surface border border-bdr-strong dark:border-bdr px-3 py-2.5 font-sans text-sm text-txt placeholder-muted/50 focus:outline-none focus:border-txt dark:focus:border-txt transition-colors"
                    autoFocus
                  />
                </div>
                <div>
                  <label className="font-sans text-caption text-muted block mb-1.5">Current password</label>
                  <input
                    type="password"
                    value={emailPassword}
                    onChange={e => setEmailPassword(e.target.value)}
                    placeholder="Confirm your password"
                    className="w-full bg-white dark:bg-surface border border-bdr-strong dark:border-bdr px-3 py-2.5 font-sans text-sm text-txt placeholder-muted/50 focus:outline-none focus:border-txt dark:focus:border-txt transition-colors"
                  />
                </div>
                <p className="font-sans text-caption text-muted/60 leading-[1.7]">
                  We will send a confirmation link to the new address. Your email will not change until you click it.
                </p>
                <div className="flex items-center gap-3">
                  <button
                    onClick={handleChangeEmail}
                    disabled={emailChanging || !newEmail.trim() || !emailPassword}
                    className="bg-txt text-bg font-sans text-caption px-5 py-2 rounded-sm hover:opacity-90 transition-opacity disabled:opacity-40"
                  >
                    {emailChanging ? 'Sending...' : 'Send confirmation'}
                  </button>
                  <button
                    onClick={() => { setShowEmailChange(false); setNewEmail(''); setEmailPassword('') }}
                    className="font-sans text-caption text-muted hover:text-txt transition-colors"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
            <div className="flex items-center justify-between py-3">
              <span className="font-sans text-small text-muted">
                {isSubscriber ? 'Pro subscriber'
                  : onTrial(user) ? `Pro trial, ${trialDaysLeft(user)} day${trialDaysLeft(user) === 1 ? '' : 's'} left`
                  : 'Free plan'}
              </span>
              {!isSubscriber && (
                <button
                  onClick={() => navigate('/pricing')}
                  className="font-sans text-caption text-txt hover:text-txt/80 transition-colors"
                >
                  {onTrial(user) ? 'Keep Pro' : 'Upgrade'}
                </button>
              )}
            </div>
          </div>
        </section>

        {/* Billing */}
        {isSubscriber && (
          <section
            className="mb-8"
          >
            <p className="font-sans text-caption text-muted mb-3">Billing</p>
            <div className="border-t border-bdr pt-3">
              <p className="font-sans text-small text-muted leading-[1.7] mb-3">
                Manage your subscription, update payment method, or download invoices.
              </p>
              <button
                onClick={handleManageBilling}
                disabled={portalLoading}
                className="font-sans text-small text-txt hover:text-txt/80 transition-colors"
              >
                {portalLoading ? 'Opening...' : 'Open billing portal \u2192'}
              </button>
            </div>
          </section>
        )}

        {/* Preferences */}
        <section
          className="mb-8"
        >
          <p className="font-sans text-caption text-muted mb-3">Preferences</p>
          <div className="border-t border-b border-bdr">
            <div className="flex items-center justify-between py-3">
              <span className="font-sans text-small text-muted">Theme</span>
              <div className="flex items-center gap-3">
                <button
                  onClick={() => { if (theme === 'dark') toggleTheme() }}
                  className={`font-sans text-caption transition-colors ${theme === 'light' ? 'text-txt dark:text-txt font-medium' : 'text-muted hover:text-txt'}`}
                >
                  Light
                </button>
                <span className="text-bdr">/</span>
                <button
                  onClick={() => { if (theme === 'light') toggleTheme() }}
                  className={`font-sans text-caption transition-colors ${theme === 'dark' ? 'text-txt dark:text-txt font-medium' : 'text-muted hover:text-txt'}`}
                >
                  Dark
                </button>
              </div>
            </div>
            <div className="flex items-start justify-between gap-6 py-3 border-t border-bdr">
              <div>
                <span className="font-sans text-small text-muted">Learn my voice from rewrites</span>
                <p className="font-sans text-caption text-muted/80 leading-[1.6] mt-1 max-w-sm">
                  Text you rewrite, and edits you copy, are added to your voice profile so rewrites sound more like you. Turning this off stops new samples; it does not delete existing ones.
                </p>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <button
                  onClick={() => setVoiceLearning(true)}
                  disabled={savingVoicePref}
                  className={`font-sans text-caption transition-colors ${voiceLearningOn ? 'text-txt dark:text-txt font-medium' : 'text-muted hover:text-txt'}`}
                >
                  On
                </button>
                <span className="text-bdr">/</span>
                <button
                  onClick={() => setVoiceLearning(false)}
                  disabled={savingVoicePref}
                  className={`font-sans text-caption transition-colors ${!voiceLearningOn ? 'text-txt dark:text-txt font-medium' : 'text-muted hover:text-txt'}`}
                >
                  Off
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Security */}
        <section
          className="mb-8"
        >
          <p className="font-sans text-caption text-muted mb-3">Security</p>
          <div className="border-t border-b border-bdr">
            <div className="flex items-start justify-between gap-6 py-3">
              <div>
                <span className="font-sans text-small text-muted">Sign out of all other devices</span>
                <p className="font-sans text-caption text-muted/80 leading-[1.6] mt-1 max-w-sm">
                  Ends every other session. You stay signed in here. Resetting your password does this automatically.
                </p>
              </div>
              <button
                onClick={handleLogoutAll}
                disabled={endingSessions}
                className="shrink-0 font-sans text-caption text-txt border border-bdr hover:border-bdr-strong px-4 py-2 rounded-sm transition-colors disabled:opacity-50"
              >
                {endingSessions ? 'Signing out...' : 'Sign out others'}
              </button>
            </div>
          </div>
        </section>

        {/* Danger zone */}
        <section
        >
          <p className="font-sans text-caption text-red-500 mb-3">Danger zone</p>
          <div className="border-t-2 border-t-red-500 pt-4">
            {!showDeleteConfirm ? (
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="font-semibold text-base text-txt mb-1">Delete your account</p>
                  <p className="font-sans text-caption text-muted leading-[1.7]">
                    Permanently remove your account, writing samples, voice profiles, and all rewrite history.
                  </p>
                </div>
                <button
                  onClick={() => setShowDeleteConfirm(true)}
                  className="flex-shrink-0 font-sans text-small text-red-500 border border-red-500/30 hover:bg-red-500 hover:text-white px-5 py-2.5 rounded-sm transition-colors"
                >
                  Delete account
                </button>
              </div>
            ) : (
              <div>
                <p className="font-sans text-small text-muted leading-[1.7] mb-1">
                  This will permanently delete your account and all data. This cannot be undone.
                </p>
                {isSubscriber && (
                  <p className="font-sans text-small text-amber-500 mb-3">
                    Your Pro subscription will be cancelled immediately.
                  </p>
                )}
                <p className="font-sans text-caption text-muted mb-3">
                  Type <span className="font-sans text-txt">DELETE</span> to confirm.
                </p>
                <div className="flex flex-wrap items-center gap-3">
                  <input
                    type="text"
                    value={confirmText}
                    onChange={(e) => setConfirmText(e.target.value)}
                    placeholder="DELETE"
                    className="bg-white dark:bg-surface border border-bdr-strong dark:border-bdr font-sans text-sm py-2.5 px-3 w-32 focus:outline-none focus:border-red-500/40 transition-colors"
                    autoFocus
                  />
                  <button
                    onClick={handleDelete}
                    disabled={confirmText !== 'DELETE' || deleting}
                    className="font-sans text-small text-red-500 disabled:text-red-500/30 border border-red-500/40 disabled:border-red-500/10 px-5 py-2.5 rounded-sm transition-colors hover:bg-red-500 hover:text-white disabled:hover:bg-transparent disabled:hover:text-red-500/30"
                  >
                    {deleting ? 'Deleting...' : 'Permanently delete'}
                  </button>
                  <button
                    onClick={() => { setShowDeleteConfirm(false); setConfirmText('') }}
                    className="font-sans text-small text-muted hover:text-txt transition-colors py-2.5"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </div>
        </section>
      </div>
    </AppShell>
  )
}
