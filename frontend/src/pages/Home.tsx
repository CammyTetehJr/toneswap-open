import { useState } from 'react'
import { Helmet } from 'react-helmet-async'
import { Navigate } from 'react-router-dom'
import Footer from '../components/Footer'
import { useAuth } from '../context/AuthContext'
import { ButtonLink, buttonClass } from '../components/ui/Button'
import EmbeddedWorkspace from '../components/workspace/EmbeddedWorkspace'
import HowItWorks from '../components/landing/HowItWorks'
import VoiceReadout from '../components/landing/VoiceReadout'
import FaqSchema from '../components/FaqSchema'
import { SITE_URL } from '../lib/site'

// The hero is the real workspace: it plays an example run, then hands over
// to the visitor with the same streaming agent signed-in users get.

const FAQS = [
  {
    q: 'What does the agent actually do?',
    a: 'It reads your draft to work out who it is for and what you are asking, makes a plan for what to change and what to keep, rewrites it in your voice, and checks that the names, dates, numbers and questions in your draft are still there. You see every change and decide what goes out.',
  },
  {
    q: 'How does it learn my voice?',
    a: 'You add a few emails you have written. ToneSwap reads your sentence length, your vocabulary and how you open and close, and every draft you rewrite teaches it more.',
  },
  {
    q: 'How is this different from ChatGPT?',
    a: 'ChatGPT writes the same way for everyone. ToneSwap builds a profile from your own writing and applies it to every rewrite.',
  },
  {
    q: 'Is it free?',
    a: 'Yes. Every new account gets 14 days of Pro free, with no credit card. After that you keep 5 free rewrites every day, or go Pro for 100 a day, every style and longer texts.',
  },
]

function SectionHeading({ title, body }: { title: string; body: string }) {
  return (
    <div className="max-w-xl">
      <h2 className="text-heading font-semibold text-txt">{title}</h2>
      <p className="mt-3 text-body text-muted">{body}</p>
    </div>
  )
}

export default function Home() {
  const { user, isLoading } = useAuth()
  const [tryOwn, setTryOwn] = useState(0)
  const [working, setWorking] = useState(false)

  if (isLoading) return null
  if (user) return <Navigate to="/dashboard" replace />


  return (
    <div className="min-h-screen overflow-x-clip">
      <Helmet>
        <title>ToneSwap | AI Email Rewriter in Your Own Voice</title>
        <meta name="description" content="Fix any email before you hit Send. ToneSwap's agent reads your draft, makes a plan and rewrites it in your own voice. Free to try, no sign-up needed." />
        <link rel="canonical" href={SITE_URL} />
      </Helmet>

      {/* Hero */}
      <section className="px-4 sm:px-8 pt-28 sm:pt-36">
        <div className="max-w-6xl mx-auto">
          <h1 className="max-w-4xl text-display sm:text-hero font-semibold text-txt">
            Fix any email <span className="sm:block">before you hit Send.</span>
          </h1>
          <p className="mt-6 max-w-xl text-body sm:text-title sm:font-normal text-muted">
            An agent that reads your draft, makes a plan and rewrites it in your voice. You see every change and decide what goes out.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <a href="#try" onClick={() => setTryOwn(n => n + 1)} className={buttonClass('primary', 'lg')}>
              Try it free
            </a>
            <ButtonLink to="/auth?mode=signup" variant="secondary" size="lg">Sign up free</ButtonLink>
          </div>
          <p className="mt-5 text-small text-muted">
            Pro free for 14 days, no card.
          </p>
        </div>

        <div id="try" className="relative max-w-6xl mx-auto mt-16 sm:mt-20 scroll-mt-24">
          <div
            aria-hidden
            className="pointer-events-none absolute -inset-x-24 -top-32 -bottom-10 transition-opacity duration-1000"
            style={{
              opacity: working ? 1 : 0.55,
              background:
                'radial-gradient(45% 40% at 50% 30%, rgb(var(--color-live) / 0.38), transparent 70%), ' +
                'radial-gradient(70% 60% at 50% 45%, rgb(var(--color-live) / 0.12), transparent 75%)',
              filter: 'blur(30px)',
            }}
          />
          <EmbeddedWorkspace surface="home" tryOwn={tryOwn} onWorkingChange={setWorking} />
        </div>
      </section>

      <section className="px-4 sm:px-8 pt-28">
        <div className="max-w-6xl mx-auto">
          <SectionHeading
            title="Four steps, in about four seconds"
            body="The same loop runs on every email. Here is what it found on the example above."
          />
          <div className="mt-10">
            <HowItWorks />
          </div>
        </div>
      </section>

      <section className="px-4 sm:px-8 pt-28">
        <div className="max-w-6xl mx-auto grid gap-10 lg:grid-cols-[2fr_3fr] lg:items-center">
          <SectionHeading
            title="It gets more like you every week"
            body="Add a few emails you have written. ToneSwap keeps a profile of how you write, and every draft you rewrite teaches it more."
          />
          <VoiceReadout />
        </div>
      </section>

      <section className="px-4 sm:px-8 pt-28">
        <div className="max-w-6xl mx-auto rounded-lg border border-bdr-strong bg-surface px-6 py-10 sm:px-10 sm:py-12 flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-heading font-semibold text-txt">Pro is free for 14 days.</h2>
            <p className="mt-2 text-body text-muted">No card. Then stay on Free, or keep Pro for $6.58 a month, billed yearly.</p>
          </div>
          <ButtonLink to="/auth?mode=signup" size="lg" className="flex-none">Start your free trial</ButtonLink>
        </div>
      </section>

      <section className="px-4 sm:px-8 py-28">
        <div className="max-w-6xl mx-auto grid gap-6 md:grid-cols-[2fr_3fr]">
          <h2 className="text-heading font-semibold text-txt">Questions</h2>
          <dl className="divide-y divide-bdr border-y border-bdr">
            <FaqSchema faqs={FAQS} />
            {FAQS.map(faq => (
              <div key={faq.q} className="py-5">
                <dt className="text-body font-medium text-txt">{faq.q}</dt>
                <dd className="mt-2 max-w-prose text-small text-muted">{faq.a}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <Footer />
    </div>
  )
}
