import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { Link } from 'react-router-dom'

// The site's button styles. Primary appears once per view; secondary is
// outlined; quiet is text only.
type Variant = 'primary' | 'secondary' | 'quiet'
type Size = 'md' | 'lg'

const BASE =
  'inline-flex items-center justify-center gap-2 font-sans font-medium rounded-md transition-colors duration-150 ' +
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-txt/40 focus-visible:ring-offset-2 focus-visible:ring-offset-bg ' +
  'disabled:opacity-50 disabled:cursor-not-allowed'

const VARIANTS: Record<Variant, string> = {
  primary: 'bg-txt text-bg hover:bg-txt/85',
  secondary: 'border border-bdr-strong text-txt hover:bg-surface-hover',
  quiet: 'text-txt/70 hover:text-txt underline-offset-4 hover:underline',
}

const SIZES: Record<Size, string> = {
  md: 'h-10 px-4 text-small',
  lg: 'h-12 px-5 text-body',
}

export function buttonClass(variant: Variant = 'primary', size: Size = 'md', extra = ''): string {
  const pad = variant === 'quiet' ? SIZES[size].replace(/px-\d+/, 'px-0') : SIZES[size]
  return [BASE, VARIANTS[variant], pad, extra].filter(Boolean).join(' ')
}

type CommonProps = { variant?: Variant; size?: Size; className?: string; children: ReactNode }

export function Button({ variant, size, className = '', ...rest }: CommonProps & ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type="button" className={buttonClass(variant, size, className)} {...rest} />
}

export function ButtonLink({ to, variant, size, className = '', children, onClick }: CommonProps & { to: string; onClick?: () => void }) {
  return (
    <Link to={to} onClick={onClick} className={buttonClass(variant, size, className)}>
      {children}
    </Link>
  )
}
