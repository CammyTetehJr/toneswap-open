import { useState } from 'react'
import { Helmet } from 'react-helmet-async'
import { CaretDown } from '@phosphor-icons/react'
import EmbeddedWorkspace from '../../components/workspace/EmbeddedWorkspace'
import Footer from '../../components/Footer'
import RelatedTools from '../../components/RelatedTools'
import BlogBreadcrumb from '../../components/BlogBreadcrumb'
import FaqSchema from '../../components/FaqSchema'
import { SITE_URL } from '../../lib/site'

const SWAPS = [
  { weak: 'I just wanted to check in...', confident: 'Checking in on the project timeline.', why: '"Just" minimizes your message before you even say it.' },
  { weak: 'Sorry to bother you, but...', confident: 'Quick question about the deliverables.', why: 'You are not bothering anyone by doing your job.' },
  { weak: 'I think maybe we should...', confident: 'I recommend we...', why: 'Double hedging ("think" + "maybe") signals you do not trust your own idea.' },
  { weak: 'Would it be okay if I...', confident: 'I plan to submit the report by Friday.', why: 'State your intent. Ask permission only when you actually need it.' },
  { weak: 'I\'m no expert, but...', confident: 'Based on the data, here\'s what I see.', why: 'Disclaimers undercut everything that follows. Let your point speak.' },
  { weak: 'Does that make sense?', confident: 'Let me know if you have questions.', why: '"Does that make sense?" implies your explanation was unclear. Shift the action to them.' },
  { weak: 'I feel like this could work...', confident: 'This approach works because...', why: '"I feel like" is vague. Give a reason and your confidence follows.' },
  { weak: 'Sorry for the late reply!', confident: 'Thanks for your patience.', why: 'Gratitude lands better than apology. It reframes the same situation positively.' },
]

const FAQS = [
  {
    q: 'Is confident the same as aggressive?',
    a: 'No. Confident writing is direct and clear. Aggressive writing attacks or dismisses. "I recommend we move the deadline" is confident. "This deadline is ridiculous" is aggressive. ToneSwap\'s Formal rewrite hits the right balance.',
  },
  {
    q: 'How do I sound confident if I genuinely am not sure?',
    a: 'Be specific about what you know and what you need. "I have reviewed the data and need more context on Q3 numbers before making a recommendation" is confident even though it admits uncertainty.',
  },
  {
    q: 'Can ToneSwap rewrite my emails to sound more confident?',
    a: 'Yes. Paste your email draft, pick Formal, and ToneSwap removes the hedging language, unnecessary apologies, and weak phrasing while keeping your meaning intact.',
  },
  {
    q: 'Should I stop being polite in emails?',
    a: 'No. Confident and polite are not opposites. "Thanks for sending this over. Here is my feedback." is both polite and confident. The goal is to remove unnecessary self-deprecation, not warmth.',
  },
]

export default function ConfidentEmails() {
  const [openFaq, setOpenFaq] = useState<number | null>(null)

  return (
    <div className="min-h-screen">
      <Helmet>
        <title>Email Phrases That Sound Confident, Not Demanding | ToneSwap</title>
        <meta name="description" content="Stop undermining yourself in emails. Learn 8 weak phrases to replace with confident alternatives. Swap 'I just wanted to...' for language that gets results." />
        <link rel="canonical" href={`${SITE_URL}/blog/confident-emails`} />
        <script type="application/ld+json">{JSON.stringify({
          '@context': 'https://schema.org',
          '@type': 'Article',
          headline: 'Email Phrases That Sound Confident, Not Demanding',
          description: "Stop undermining yourself in emails. Learn 8 weak phrases to replace with confident alternatives. Swap 'I just wanted to...' for language that gets results.",
          datePublished: '2026-03-22',
          dateModified: '2026-03-22',
          url: `${SITE_URL}/blog/confident-emails`,
          author: { '@type': 'Organization', name: 'ToneSwap', url: SITE_URL },
          publisher: { '@type': 'Organization', name: 'ToneSwap', url: SITE_URL },
        })}</script>
      </Helmet>
      <BlogBreadcrumb current="Email Phrases That Sound Confident" />

      <div className="hidden sm:block fixed inset-0 pointer-events-none overflow-hidden">
      </div>

      <section className="pt-32 pb-16 px-6 sm:px-8 relative">
        <div className="max-w-[680px] mx-auto">
          <div className="font-sans text-caption text-txt mb-5">
            Email writing
          </div>
          <h1 className="text-heading sm:text-display font-semibold text-txt mb-5">
            Email phrases that sound{' '}
            confident, not demanding
          </h1>
          <p className="text-body text-txt/60 max-w-[680px] mb-4 leading-[1.9]">
            "Just wanted to check in." "Sorry to bother you." "Does that make sense?" These phrases feel polite but they undermine your message. Here are 8 swaps that make you sound confident without sounding aggressive.
          </p>
          <p className="text-sm text-txt/40">4 min read</p>
        </div>
      </section>

      <section className="px-6 sm:px-8 pb-20 relative">
        <div className="max-w-[680px] mx-auto space-y-4">
          {SWAPS.map((s, i) => (
            <div
              key={i}
              className="border-b border-bdr pb-5"
            >
              <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto_1fr] gap-3 sm:gap-4 items-center mb-3">
                <div className="bg-surface-hover dark:bg-overlay/[0.03] border border-bdr border-l-[3px] border-l-muted px-5 py-2.5">
                  <p className="font-sans text-caption text-muted mb-1">Instead of</p>
                  <p className="text-sm text-txt/60 italic">{s.weak}</p>
                </div>
                <div className="bg-white dark:bg-surface border border-bdr border-l-[3px] border-l-txt px-5 py-2.5">
                  <p className="font-sans text-caption text-txt mb-1">Try</p>
                  <p className="text-sm text-txt/60">{s.confident}</p>
                </div>
              </div>
              <p className="text-xs text-txt/40 leading-relaxed">{s.why}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="px-6 sm:px-8 py-16 border-t border-bdr">
        <div className="max-w-5xl mx-auto">
          <div className="max-w-[680px] mb-8">
            <h2 className="font-semibold text-2xl text-txt mb-2">Rewrite your email with confidence</h2>
            <p className="font-sans text-small text-muted leading-[1.8]">Paste your draft below. Formal removes the hedging and self-deprecation.</p>
          </div>
          <div>
            <EmbeddedWorkspace surface="tool" preset={{ intent: 'formal' }} />
          </div>
        </div>
      </section>

      <RelatedTools current="/blog/confident-emails" />

      <section className="px-6 sm:px-8 py-12 sm:py-16 border-t border-bdr">
        <div className="max-w-3xl mx-auto">
          <div className="grid grid-cols-1 lg:grid-cols-[1fr_2fr] gap-12 lg:gap-20">
            <div>
              <h2 className="font-semibold text-2xl text-txt">Questions</h2>
            </div>
            <div>
              <FaqSchema faqs={FAQS} />
              {FAQS.map((faq, i) => (
                <div key={i} className="border-b border-bdr last:border-0">
                  <button onClick={() => setOpenFaq(openFaq === i ? null : i)} className="w-full flex items-center justify-between gap-6 py-5 text-left group">
                    <span className="font-sans text-small text-txt/80 group-hover:text-txt transition-colors duration-150">{faq.q}</span>
                    <span className="flex-shrink-0 font-sans text-muted text-lg leading-none">+</span>
                  </button>
                  <>
                    <div hidden={openFaq !== i} style={{ height: 'auto', opacity: 1 }} className="overflow-hidden">
                      <p className="pb-5 font-sans text-caption text-muted leading-[1.8] pr-8">{faq.a}</p>
                    </div>
                  </>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  )
}
