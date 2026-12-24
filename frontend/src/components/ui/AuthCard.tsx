import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import Logo from './Logo'

// Centred single-task card for the account flows (forgot and reset password).
export default function AuthCard({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-20">
      <div className="w-full max-w-sm">
        <Link to="/" aria-label="ToneSwap home" className="mb-8 flex justify-center">
          <Logo />
        </Link>
        <div className="rounded-lg border border-bdr-strong bg-surface p-6 sm:p-8">{children}</div>
      </div>
    </div>
  )
}
