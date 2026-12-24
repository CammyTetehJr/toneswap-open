import { useRef, useState, useEffect } from 'react'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import Logo from './ui/Logo'
import { ButtonLink } from './ui/Button'
import { SquaresFour, Waveform, ClockCounterClockwise, Sliders, SignOut, CaretDown, Sun, Moon } from '@phosphor-icons/react'
import toast from 'react-hot-toast'
import { creditsApi } from '../lib/api'
import { analytics } from '../lib/analytics'
import { useTheme } from '../context/ThemeContext'
import { hasProAccess, isPaying, onTrial, trialDaysLeft } from '../lib/plan'
import { APP_PATHS } from '../lib/appShell'

const TOOL_GROUPS = [
  {
    label: 'Rewrite',
    tools: [
      { href: '/professional-email-rewriter', label: 'Email Rewriter' },
      { href: '/email-tone-checker', label: 'Tone Checker' },
      { href: '/tone-changer', label: 'Tone Changer' },
      { href: '/paraphrase-tool', label: 'Paraphraser' },
      { href: '/essay-rewriter', label: 'Essay Rewriter' },
    ],
  },
]

export default function Navbar() {
  const { user, isLoading, logout } = useAuth()
  const { theme, toggleTheme } = useTheme()
  const navigate = useNavigate()
  const location = useLocation()
  const [dropdownOpen, setDropdownOpen] = useState(false)
  const [toolsOpen, setToolsOpen] = useState(false)
  const dropdownRef = useRef<HTMLDivElement>(null)
  const toolsRef = useRef<HTMLDivElement>(null)

  const handleLogout = () => {
    analytics.logout()
    logout()
    navigate('/')
  }

  useEffect(() => {
    if (!dropdownOpen && !toolsOpen) return
    const handler = (e: MouseEvent) => {
      if (dropdownOpen && dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownOpen(false)
      }
      if (toolsOpen && toolsRef.current && !toolsRef.current.contains(e.target as Node)) {
        setToolsOpen(false)
      }
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [dropdownOpen, toolsOpen])

  const navLink = (active: boolean) =>
    `px-3 h-9 inline-flex items-center rounded-md text-small transition-colors ${active ? 'text-txt' : 'text-txt/60 hover:text-txt hover:bg-overlay/[0.04]'}`
  const menuItem = 'flex w-full items-center gap-2.5 px-3 h-9 rounded-md text-small text-txt/75 hover:text-txt hover:bg-surface-hover transition-colors'

  // The signed-in app has its own sidebar (components/app/AppShell).
  if ((user || isLoading) && APP_PATHS.includes(location.pathname)) return null

  return (
    <header data-nosnippet className="fixed top-0 left-0 right-0 z-50 border-b border-bdr bg-bg/75 backdrop-blur-md">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
        <Link to="/" aria-label="ToneSwap home" className="flex-none">
          <Logo />
        </Link>

        <nav className="flex items-center gap-0.5 min-w-0">
          <div className="relative" ref={toolsRef}>
            <button
              onClick={() => setToolsOpen(o => !o)}
              aria-expanded={toolsOpen}
              className={`${navLink(toolsOpen)} gap-1`}
            >
              Tools
              <CaretDown className={`w-3.5 h-3.5 transition-transform ${toolsOpen ? 'rotate-180' : ''}`} />
            </button>

            {toolsOpen && (
              <div className="fixed inset-x-4 top-16 md:absolute md:inset-x-auto md:left-0 md:top-full md:mt-2 md:w-[240px] rounded-lg border border-bdr-strong bg-surface p-1.5 shadow-[0_16px_48px_-12px_rgb(0_0_0/0.45)] z-50 max-h-[70vh] overflow-y-auto">
                {TOOL_GROUPS.map((group) => (
                  <div key={group.label} className="py-1">
                    <p className="px-3 pb-1 pt-1.5 text-caption text-muted">{group.label}</p>
                    {group.tools.map((tool) => (
                      <Link key={tool.href} to={tool.href} onClick={() => setToolsOpen(false)} className={`${menuItem} justify-between`}>
                        <span>{tool.label}</span>
                      </Link>
                    ))}
                  </div>
                ))}
              </div>
            )}
          </div>

          {user && (
            <Link to="/dashboard" className={`${navLink(location.pathname === '/dashboard')} hidden sm:inline-flex`}>
              Workspace
            </Link>
          )}

          <Link to="/pricing" className={`${navLink(location.pathname === '/pricing')} hidden sm:inline-flex`}>
            Pricing
          </Link>
          <Link to="/blog" className={`${navLink(location.pathname.startsWith('/blog'))} hidden md:inline-flex`}>
            Blog
          </Link>
        </nav>

        <div className="flex items-center gap-1.5 flex-none">
          <button
            onClick={toggleTheme}
            className="w-10 h-10 flex items-center justify-center rounded-md text-txt/60 hover:text-txt hover:bg-overlay/[0.05] transition-colors"
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
          {user ? (
            <div className="relative flex items-center" ref={dropdownRef}>
              <button
                onClick={() => setDropdownOpen(o => !o)}
                aria-expanded={dropdownOpen}
                className="w-10 h-10 rounded-full border border-bdr-strong bg-surface flex items-center justify-center text-small font-semibold text-txt hover:bg-surface-hover transition-colors"
                aria-label="Account menu"
              >
                {user.email[0].toUpperCase()}
              </button>

              {dropdownOpen && (
                <div className="absolute right-0 top-full mt-2 w-[240px] rounded-lg border border-bdr-strong bg-surface p-1.5 shadow-[0_16px_48px_-12px_rgb(0_0_0/0.45)] z-50">
                  <div className="px-3 py-2.5">
                    <p className="text-small font-medium text-txt truncate">{user.email}</p>
                    <p className="mt-0.5 text-caption text-muted">
                      {onTrial(user)
                        ? `Pro trial, ${trialDaysLeft(user)} day${trialDaysLeft(user) === 1 ? '' : 's'} left`
                        : hasProAccess(user) ? 'Pro plan' : 'Free plan'}
                    </p>
                  </div>

                  <div className="border-t border-bdr py-1">
                    <Link to="/dashboard" onClick={() => setDropdownOpen(false)} className={menuItem}>
                      <SquaresFour size={16} className="text-muted flex-shrink-0" />
                      Workspace
                    </Link>
                    <Link to="/voice" onClick={() => setDropdownOpen(false)} className={menuItem}>
                      <Waveform size={16} className="text-muted flex-shrink-0" />
                      My Voice
                    </Link>
                    <Link to="/history" onClick={() => setDropdownOpen(false)} className={menuItem}>
                      <ClockCounterClockwise size={16} className="text-muted flex-shrink-0" />
                      History
                    </Link>
                  </div>

                  <div className="sm:hidden border-t border-bdr py-1">
                    <Link to="/pricing" onClick={() => setDropdownOpen(false)} className={menuItem}>Pricing</Link>
                    <Link to="/blog" onClick={() => setDropdownOpen(false)} className={menuItem}>Blog</Link>
                  </div>

                  <div className="border-t border-bdr py-1">
                    {isPaying(user) && (
                      <button
                        onClick={async () => {
                          setDropdownOpen(false)
                          try {
                            const { portal_url } = await creditsApi.portal()
                            window.location.href = portal_url
                          } catch {
                            toast.error('Could not open billing portal.')
                          }
                        }}
                        className={menuItem}
                      >
                        <Sliders size={16} className="text-muted flex-shrink-0" />
                        Manage billing
                      </button>
                    )}
                    <Link to="/settings" onClick={() => setDropdownOpen(false)} className={menuItem}>
                      <Sliders size={16} className="text-muted flex-shrink-0" />
                      Settings
                    </Link>
                  </div>

                  <div className="border-t border-bdr pt-1">
                    <button onClick={() => { setDropdownOpen(false); handleLogout() }} className={`${menuItem} hover:text-redline`}>
                      <SignOut size={16} className="flex-shrink-0" />
                      Sign out
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : !isLoading ? (
            <div className="ts-signed-out-only flex items-center gap-1">
              <Link to="/auth" className="hidden min-[400px]:inline-flex h-10 items-center px-3 rounded-md text-small text-txt/70 hover:text-txt whitespace-nowrap transition-colors">
                Sign in
              </Link>
              <ButtonLink to="/auth?mode=signup" className="whitespace-nowrap">Sign up</ButtonLink>
            </div>
          ) : null}
        </div>
      </div>
    </header>
  )
}
