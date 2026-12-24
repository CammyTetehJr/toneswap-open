import { useState } from 'react'
import { Helmet } from 'react-helmet-async'
import { CaretDown } from '@phosphor-icons/react'
import EmbeddedWorkspace from '../../components/workspace/EmbeddedWorkspace'
import Footer from '../../components/Footer'
import RelatedTools from '../../components/RelatedTools'
import BlogBreadcrumb from '../../components/BlogBreadcrumb'
import FaqSchema from '../../components/FaqSchema'
import { SITE_URL } from '../../lib/site'

const EXAMPLES = [
  {
    scenario: 'Rejecting an idea',
    blunt: 'This won\'t work. The numbers don\'t support it.',
    softened: 'I see the thinking behind this. The numbers raise some concerns though. Can we explore an alternative that addresses the budget gap?',
  },
  {
    scenario: 'Missed deadline',
    blunt: 'You missed the deadline. This is the second time.',
    softened: 'I noticed the report came in after the deadline. I want to make sure you have what you need to stay on track. Is there a blocker I can help with?',
  },
  {
    scenario: 'Critical feedback',
    blunt: 'This draft is messy and unclear. Rewrite it.',
    softened: 'The core idea is solid. The structure could use some work to make the argument clearer. Would it help if I pointed out the sections that need the most attention?',
  },
  {
    scenario: 'Saying no to a request',
    blunt: 'No, I can\'t take this on right now.',
    softened: 'I don\'t have capacity for this right now. Could we revisit it next week, or is there someone else who could help in the meantime?',
  },
  {
    scenario: 'Pointing out an error',
    blunt: 'You got the numbers wrong in slide 5.',
    softened: 'Quick flag: the figures on slide 5 look different from what I have in the source doc. Worth double-checking before the meeting.',
  },
  {
    scenario: 'Pushing back on scope',
    blunt: 'That\'s not what we agreed on. This is scope creep.',
    softened: 'This goes beyond what we originally scoped. Happy to explore it, but let\'s align on timeline and priority first so nothing else slips.',
  },
]

const FAQS = [
  {
    q: 'How do I soften a message without sounding passive?',
    a: 'The key is to be specific about the issue while offering a path forward. "The deadline was missed" is a fact. "Is there a blocker I can help with?" shows you are still direct but collaborative. Vague softening ("It would be great if maybe...") is passive. Specific softening is leadership.',
  },
  {
    q: 'When should I NOT soften my message?',
    a: 'When safety, legal compliance, or repeated issues are involved. "This violates our data policy and needs to be fixed today" should not be softened. Reserve directness for when the stakes justify it.',
  },
  {
    q: 'Can ToneSwap soften my messages automatically?',
    a: 'Yes. Paste your blunt draft, pick Friendlier for casual contexts or Formal for professional ones. ToneSwap preserves your meaning while adjusting the delivery.',
  },
  {
    q: 'What is the difference between softening and sugar-coating?',
    a: 'Softening keeps the message intact but adjusts the delivery. Sugar-coating removes the message entirely. "The project has some challenges" is sugar-coating if the project is failing. "The project is behind schedule. Here is what I think we should change." is softened but honest.',
  },
]

export default function SoftenBluntMessage() {
  const [openFaq, setOpenFaq] = useState<number | null>(null)

  return (
    <div className="min-h-screen">
      <Helmet>
        <title>How to Soften a Blunt Message Without Losing Your Point | ToneSwap</title>
        <meta name="description" content="Learn to deliver hard truths without damaging relationships. 6 real scenarios with blunt vs softened versions. Fix your tone instantly with ToneSwap." />
        <link rel="canonical" href={`${SITE_URL}/blog/soften-blunt-message`} />
        <script type="application/ld+json">{JSON.stringify({
          '@context': 'https://schema.org',
          '@type': 'Article',
          headline: 'How to Soften a Blunt Message Without Losing Your Point',
          description: 'Learn to deliver hard truths without damaging relationships. 6 real scenarios with blunt vs softened versions. Fix your tone instantly with ToneSwap.',
          datePublished: '2026-03-22',
          dateModified: '2026-03-22',
          url: `${SITE_URL}/blog/soften-blunt-message`,
          author: { '@type': 'Organization', name: 'ToneSwap', url: SITE_URL },
          publisher: { '@type': 'Organization', name: 'ToneSwap', url: SITE_URL },
        })}</script>
      </Helmet>
      <BlogBreadcrumb current="How to Soften a Blunt Message" />

      <div className="hidden sm:block fixed inset-0 pointer-events-none overflow-hidden">
      </div>

      <section className="pt-32 pb-16 px-6 sm:px-8 relative">
        <div className="max-w-[680px] mx-auto">
          <div className="font-sans text-caption text-txt mb-5">
            Communication
          </div>
          <h1 className="text-heading sm:text-display font-semibold text-txt mb-5">
            How to soften a blunt message{' '}
            without losing your point
          </h1>
          <p className="text-body text-txt/60 max-w-[680px] mb-4 leading-[1.9]">
            Being direct is good. Being so direct that people stop listening is not. Here are 6 common workplace scenarios where a small tone shift makes the difference between feedback that lands and feedback that burns.
          </p>
          <p className="text-sm text-txt/40">4 min read</p>
        </div>
      </section>

      <section className="px-6 sm:px-8 pb-20 relative">
        <div className="max-w-[680px] mx-auto space-y-5">
          {EXAMPLES.map((ex, i) => (
            <div
              key={i}
              className="border-b border-bdr pb-5"
            >
              <h2 className="text-sm font-semibold text-txt/70 mb-4">{ex.scenario}</h2>
              <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto_1fr] gap-3 sm:gap-4 items-start">
                <div className="bg-surface-hover dark:bg-overlay/[0.03] border border-bdr border-l-[3px] border-l-muted px-5 py-3">
                  <p className="font-sans text-caption text-muted mb-1.5">Too blunt</p>
                  <p className="text-sm text-txt/60 italic leading-relaxed">{ex.blunt}</p>
                </div>
                <div className="bg-white dark:bg-surface border border-bdr border-l-[3px] border-l-txt px-5 py-3">
                  <p className="font-sans text-caption text-txt mb-1.5">Softened</p>
                  <p className="text-sm text-txt/60 leading-relaxed">{ex.softened}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="px-6 sm:px-8 py-16 border-t border-bdr">
        <div className="max-w-5xl mx-auto">
          <div className="max-w-[680px] mb-8">
            <h2 className="font-semibold text-2xl text-txt mb-2">Soften your message now</h2>
            <p className="font-sans text-small text-muted leading-[1.8]">Paste your blunt draft below. Friendlier softens the delivery while keeping the substance.</p>
          </div>
          <div>
            <EmbeddedWorkspace surface="tool" preset={{ intent: 'friendlier' }} />
          </div>
        </div>
      </section>

      <RelatedTools current="/blog/soften-blunt-message" />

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
