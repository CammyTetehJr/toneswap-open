import { Link } from 'react-router-dom'
import Logo from './ui/Logo'

const COLUMNS: { title: string; links: { label: string; to: string }[] }[] = [
  {
    title: 'Product',
    links: [
      { label: 'Email Rewriter', to: '/professional-email-rewriter' },
      { label: 'Tone Changer', to: '/tone-changer' },
      { label: 'Essay Rewriter', to: '/essay-rewriter' },
      { label: 'Pricing', to: '/pricing' },
    ],
  },
  {
    title: 'Email help',
    links: [
      { label: 'Say no politely', to: '/email/say-no' },
      { label: 'Follow up', to: '/email/follow-up' },
      { label: 'Apologize', to: '/email/apology' },
      { label: 'Ask politely', to: '/email/ask-politely' },
      { label: 'Reply professionally', to: '/email/reply' },
    ],
  },
  {
    title: 'Guides',
    links: [
      { label: 'Blog', to: '/blog' },
    ],
  },
]

export default function Footer() {
  return (
    <footer className="border-t border-bdr px-4 sm:px-8 pt-12 pb-10">
      <div className="max-w-6xl mx-auto grid gap-10 md:grid-cols-[2fr_1fr_1fr_1fr]">
        <div>
          <Logo />
          <p className="mt-3 max-w-xs text-small text-muted">Fix any email before you hit Send.</p>
          <p className="mt-6 text-caption text-muted">&copy; 2026 ToneSwap</p>
        </div>
        {COLUMNS.map(col => (
          <div key={col.title}>
            <h2 className="text-small font-semibold text-txt">{col.title}</h2>
            <ul className="mt-3 space-y-2">
              {col.links.map(l => (
                <li key={l.label}>
                  <Link to={l.to} className="text-small text-muted hover:text-txt transition-colors">{l.label}</Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </footer>
  )
}
