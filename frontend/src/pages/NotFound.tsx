import { Helmet } from 'react-helmet-async'
import { Link } from 'react-router-dom'
import Footer from '../components/Footer'

// Any address no route matches. The server answers these with a 404
// (backend/app/main.py) and this page is noindex.
const PAGES = [
  { to: '/', label: 'Fix an email' },
  { to: '/tone-changer', label: 'Tone changer' },
  { to: '/blog', label: 'Writing guides' },
  { to: '/pricing', label: 'Pricing' },
]

export default function NotFound() {
  return (
    <div className="min-h-screen">
      <Helmet>
        <title>Page not found | ToneSwap</title>
        <meta name="robots" content="noindex,nofollow" />
      </Helmet>
      <div className="pt-28 sm:pt-32 pb-12 sm:pb-16 px-6 sm:px-8">
        <div className="max-w-[680px] mx-auto">
          <h1 className="font-semibold text-3xl text-txt mb-2">Page not found</h1>
          <p className="font-sans text-small text-muted leading-[1.8] mb-10">
            There is no page at this address. It may have moved, or the link has a typo. These are the main pages:
          </p>
          <ul className="space-y-3">
            {PAGES.map(p => (
              <li key={p.to}>
                <Link to={p.to} className="font-sans text-small text-txt underline underline-offset-4 hover:text-txt/80 transition-colors">
                  {p.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <Footer />
    </div>
  )
}
