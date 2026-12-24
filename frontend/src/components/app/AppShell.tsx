import { useEffect, useState, type ReactNode } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Moon, Sun, SignOut, List, X } from '@phosphor-icons/react'
import toast from 'react-hot-toast'
import Logo from '../ui/Logo'
import { useAuth } from '../../context/AuthContext'
import { useTheme } from '../../context/ThemeContext'
import { analytics } from '../../lib/analytics'
import { creditsApi, historyApi, voiceApi, DATA_CHANGED_EVENT, type BalanceResponse, type RewriteItem } from '../../lib/api'
import { hasProAccess, isPaying, onTrial, trialDaysLeft } from '../../lib/plan'
import { readSnapshot, writeSnapshot } from '../../lib/pageSnapshot'
import { messageLabel, parseUtc } from '../../lib/appShell'
import { session } from '../../lib/storage'

// The signed-in app's sidebar layout, used instead of the marketing nav
// (Navbar hides itself on these routes).

export interface ShellData {
  recent: RewriteItem[]
  balance: BalanceResponse | null
  voiceSampleCount: number
}

interface Props {
  children: ReactNode
  /** The page already loads these; without them the shell loads its own. */
  data?: ShellData | null
  /** Open a recent message (the workspace loads it in place). */
  onOpen?: (item: RewriteItem) => void
  /** Start a new message (the workspace clears in place). */
  onNew?: () => void
}

const RECENT_SHOWN = 8



function relative(iso: string): string {
  const mins = Math.floor((Date.now() - parseUtc(iso)) / 60000)
  if (mins < 1) return 'now'
  if (mins < 60) return `${mins}m`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `${hours}h`
  const days = Math.floor(hours / 24)
  if (days < 7) return `${days}d`
  return `${Math.floor(days / 7)}w`
}

export default function AppShell({ children, data, onOpen, onNew }: Props) {
  const { user, logout } = useAuth()
  const { theme, toggleTheme } = useTheme()
  const navigate = useNavigate()
  const location = useLocation()
  // A reload paints the sidebar as it was, then refreshes it in one update.
  const [own, setOwn] = useState<ShellData | null>(() => (data === undefined ? readSnapshot<ShellData>('shell', user?.id) : null))
  const [version, setVersion] = useState(0)
  const [menuOpen, setMenuOpen] = useState(false)

  // Pages that do not load the shell's data themselves (History, Voice, Settings).
  useEffect(() => {
    if (data !== undefined || !user) return
    let cancelled = false
    Promise.allSettled([historyApi.list(), creditsApi.balance(), voiceApi.getProfile()]).then(([h, b, v]) => {
      if (cancelled) return
      setOwn(prev => {
        const next: ShellData = {
          recent: h.status === 'fulfilled' ? h.value.slice(0, RECENT_SHOWN) : prev?.recent ?? [],
          balance: b.status === 'fulfilled' ? b.value : prev?.balance ?? null,
          voiceSampleCount: v.status === 'fulfilled' ? v.value.sample_count : prev?.voiceSampleCount ?? 0,
        }
        writeSnapshot('shell', user.id, next)
        return next
      })
    })
    return () => { cancelled = true }
  }, [data, user, version])

  useEffect(() => {
    const onChange = () => setVersion(n => n + 1)
    window.addEventListener(DATA_CHANGED_EVENT, onChange)
    return () => window.removeEventListener(DATA_CHANGED_EVENT, onChange)
  }, [])

  // Cmd/Ctrl+N starts a new message from anywhere in the app.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'n' && !e.shiftKey) {
        e.preventDefault()
        startNew()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  useEffect(() => { setMenuOpen(false) }, [location.pathname])

  const shown = data ?? own
  const startNew = () => {
    setMenuOpen(false)
    if (onNew) onNew()
    else navigate('/dashboard')
  }
  const open = (item: RewriteItem) => {
    setMenuOpen(false)
    if (onOpen) return onOpen(item)
    // The dashboard picks this up on load.
    session.set('ts_load_item', JSON.stringify({ input: item.original_text, output: item.rewritten_text }))
    navigate('/dashboard')
  }
  const signOut = () => {
    analytics.logout()
    logout()
    navigate('/')
  }
  const billing = async () => {
    try {
      const { portal_url } = await creditsApi.portal()
      window.location.href = portal_url
    } catch {
      toast.error('Could not open billing. Try again.')
    }
  }

  const item = (active: boolean) =>
    `flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-left text-small transition-colors ${active ? 'bg-surface-hover text-txt' : 'text-txt/75 hover:bg-surface-hover hover:text-txt'}`
  const left = shown?.balance?.daily_remaining
  const plan = user && onTrial(user)
    ? `Pro trial, ${trialDaysLeft(user)} day${trialDaysLeft(user) === 1 ? '' : 's'} left`
    : user && hasProAccess(user) ? 'Pro' : 'Free plan'

  const sidebar = (
    <nav aria-label="App" className="flex h-full min-h-0 flex-col gap-1 px-3 py-3.5">
      <div className="flex items-center justify-between px-1.5 pb-3">
        <Link to="/dashboard" aria-label="ToneSwap workspace"><Logo /></Link>
        <button type="button" onClick={() => setMenuOpen(false)} aria-label="Close menu" className="rounded-md p-1.5 text-muted hover:bg-surface-hover hover:text-txt lg:hidden">
          <X size={18} />
        </button>
      </div>
      <button type="button" onClick={startNew} className="mb-3 flex h-9 w-full items-center justify-between rounded-md bg-txt px-3 text-small font-medium text-bg transition-opacity hover:opacity-90">
        New message
        <span className="text-caption opacity-60">{navigator.platform?.includes('Mac') ? '⌘N' : 'Ctrl N'}</span>
      </button>

      <div className="flex items-center justify-between px-2.5 pb-1 pt-2">
        <span className="text-caption font-medium text-muted">Recent</span>
        <Link to="/history" className="text-caption text-muted hover:text-txt transition-colors">All</Link>
      </div>
      <ul className="min-h-0 flex-1 overflow-y-auto">
        {shown && shown.recent.length === 0 && (
          <li className="px-2.5 py-1.5 text-caption text-muted">Your messages will show here.</li>
        )}
        {shown?.recent.slice(0, RECENT_SHOWN).map(r => (
          <li key={r.id}>
            <button type="button" onClick={() => open(r)} title={r.original_text.slice(0, 200)} className={item(false)}>
              <span className="min-w-0 truncate">{messageLabel(r.original_text)}</span>
              <span className="flex-none text-caption text-muted tabular-nums">{relative(r.created_at)}</span>
            </button>
          </li>
        ))}
      </ul>

      <div className="flex flex-col gap-0.5 border-t border-bdr pt-2">
        <Link to="/voice" className={item(location.pathname === '/voice')}>
          <span>Your voice</span>
          {shown && <span className="text-caption text-muted">{shown.voiceSampleCount ? `${shown.voiceSampleCount} sample${shown.voiceSampleCount === 1 ? '' : 's'}` : 'Set up'}</span>}
        </Link>
        <Link to="/history" className={item(location.pathname === '/history')}><span>History</span></Link>
        <Link to="/settings" className={item(location.pathname === '/settings')}><span>Settings</span></Link>
      </div>

      <div className="mt-2 rounded-lg border border-bdr px-3 py-2.5 text-caption">
        <p className="font-medium text-txt">{plan}</p>
        {left != null && <p className="mt-0.5 text-muted tabular-nums">{left === 0 ? 'No rewrites left today' : `${left} rewrite${left === 1 ? '' : 's'} left today`}</p>}
        {plan === 'Free plan' && <Link to="/pricing" className="mt-1.5 inline-block text-txt underline underline-offset-4">Upgrade</Link>}
        {isPaying(user) && <button type="button" onClick={billing} className="mt-1.5 text-txt underline underline-offset-4">Billing</button>}
      </div>

      <div className="mt-1 flex items-center gap-1 px-1">
        <span className="min-w-0 flex-1 truncate text-caption text-muted" title={user?.email}>{user?.email}</span>
        <button type="button" onClick={toggleTheme} aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'} className="rounded-md p-1.5 text-muted hover:bg-surface-hover hover:text-txt transition-colors">
          {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
        </button>
        <button type="button" onClick={signOut} aria-label="Sign out" className="rounded-md p-1.5 text-muted hover:bg-surface-hover hover:text-redline transition-colors">
          <SignOut size={16} />
        </button>
      </div>
    </nav>
  )

  return (
    <div className="flex h-[100dvh] min-h-0 bg-bg">
      <aside className="hidden w-[240px] flex-none border-r border-bdr lg:block">{sidebar}</aside>
      {menuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button type="button" aria-label="Close menu" onClick={() => setMenuOpen(false)} className="absolute inset-0 bg-black/50" />
          <aside className="relative h-full w-[272px] border-r border-bdr bg-bg">{sidebar}</aside>
        </div>
      )}
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex h-12 flex-none items-center gap-2 border-b border-bdr px-3 lg:hidden">
          <button type="button" onClick={() => setMenuOpen(true)} aria-label="Open menu" className="rounded-md p-1.5 text-txt/80 hover:bg-surface-hover">
            <List size={20} />
          </button>
          <Link to="/dashboard" aria-label="ToneSwap workspace"><Logo /></Link>
        </div>
        <main className="min-h-0 flex-1 overflow-y-auto">{children}</main>
      </div>
    </div>
  )
}
