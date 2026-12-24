import { useState } from 'react'
import { Helmet } from 'react-helmet-async'
import { CaretDown, Check } from '@phosphor-icons/react'
import EmbeddedWorkspace from '../../components/workspace/EmbeddedWorkspace'
import Footer from '../../components/Footer'
import RelatedTools from '../../components/RelatedTools'
import BlogBreadcrumb from '../../components/BlogBreadcrumb'
import FaqSchema from '../../components/FaqSchema'
import { SITE_URL } from '../../lib/site'

const STEPS = [
  {
    number: '1',
    title: 'Define your goal in one sentence',
    description: 'Before rewriting, answer: "What do I need the reader to do after reading this?" If you cannot answer in one sentence, your email is probably trying to do too much. Split it.',
    before: 'I wanted to touch base about the project and also discuss the timeline and maybe talk about budget too and see if you had thoughts on the team structure.',
    after: 'Can we lock in the Q3 timeline by Friday? I have two options to propose.',
  },
  {
    number: '2',
    title: 'Cut the warm-up paragraph',
    description: 'Most emails open with a paragraph that says nothing: "I hope this finds you well. I wanted to reach out regarding..." Delete it. Start with your point.',
    before: 'Hi Sarah, I hope you\'re doing well! I wanted to reach out to you regarding the quarterly report. As you know, it\'s been a busy quarter and there\'s a lot to cover.',
    after: 'Hi Sarah, the Q3 report is due Thursday. Here\'s what I need from your team.',
  },
  {
    number: '3',
    title: 'Replace passive with active voice',
    description: 'Passive voice ("The report was reviewed by the team") hides who did what. Active voice ("The team reviewed the report") is shorter, clearer, and more confident.',
    before: 'The proposal was reviewed and it was decided that changes should be made to the budget section before it is submitted.',
    after: 'I reviewed the proposal. The budget section needs changes before we submit.',
  },
  {
    number: '4',
    title: 'Remove hedge words',
    description: 'Count how many times you wrote "just", "maybe", "I think", "sort of", "kind of", or "perhaps". Each one weakens your message. Remove them unless they add genuine nuance.',
    before: 'I just wanted to maybe suggest that we could perhaps consider sort of moving the deadline if that would be okay.',
    after: 'I recommend moving the deadline to the 15th. That gives us time to address the feedback.',
  },
  {
    number: '5',
    title: 'End with a clear next step',
    description: 'Every email should end with who needs to do what by when. "Let me know your thoughts" is not a next step. "Can you confirm by Wednesday?" is.',
    before: 'Let me know your thoughts when you get a chance. Happy to discuss further if needed. Thanks!',
    after: 'Can you confirm the revised timeline by Wednesday? I will update the team once I hear back.',
  },
]

const FAQS = [
  {
    q: 'How long should a professional email be?',
    a: 'As short as possible while covering everything the reader needs. Most emails should be under 150 words. If your email is over 200 words, consider whether it should be a meeting instead.',
  },
  {
    q: 'Can ToneSwap rewrite my email professionally?',
    a: 'Yes. Paste your draft, pick Formal, and ToneSwap applies all five steps: cuts filler, uses active voice, removes hedging, and tightens the closing.',
  },
  {
    q: 'Should I always be brief?',
    a: 'Not always. Sensitive topics (performance feedback, bad news, relationship-building) sometimes need more words. But even in those cases, the words should all earn their place.',
  },
  {
    q: 'What tone should I use for cold emails?',
    a: 'A persuasive tone works best for cold outreach: action-oriented without being aggressive. For follow-ups, a friendly, brief tone keeps things concise and human.',
  },
]

export default function EmailRewriteChecklist() {
  const [openFaq, setOpenFaq] = useState<number | null>(null)

  return (
    <div className="min-h-screen">
      <Helmet>
        <title>Rewrite an Email Professionally: 5-Step Checklist | ToneSwap</title>
        <meta name="description" content="A 5-step checklist to make any email sound professional: set the goal, cut the warm-up, use active voice, drop hedge words, end with a clear next step." />
        <link rel="canonical" href={`${SITE_URL}/blog/email-rewrite-checklist`} />
        <script type="application/ld+json">{JSON.stringify({
          '@context': 'https://schema.org',
          '@type': 'Article',
          headline: 'The Professional Email Rewrite Checklist: 5 Steps',
          description: 'A 5-step checklist to make any email sound professional: set the goal, cut the warm-up, use active voice, drop hedge words, end with a clear next step.',
          datePublished: '2026-03-22',
          dateModified: '2026-10-11',
          url: `${SITE_URL}/blog/email-rewrite-checklist`,
          author: { '@type': 'Organization', name: 'ToneSwap', url: SITE_URL },
          publisher: { '@type': 'Organization', name: 'ToneSwap', url: SITE_URL },
        })}</script>
      </Helmet>
      <BlogBreadcrumb current="Professional Email Rewrite Checklist" />

      <div className="hidden sm:block fixed inset-0 pointer-events-none overflow-hidden">
      </div>

      <section className="pt-32 pb-16 px-6 sm:px-8 relative">
        <div className="max-w-[680px] mx-auto">
          <div className="font-sans text-caption text-txt mb-5">
            Email writing
          </div>
          <h1 className="text-heading sm:text-display font-semibold text-txt mb-5">
            The professional email rewrite{' '}
            checklist
          </h1>
          <p className="text-body text-txt/60 max-w-[680px] mb-4 leading-[1.9]">
            Most emails are too long, too vague, and too passive. This 5-step checklist turns any draft into a clear, professional message that gets a response.
          </p>
          <p className="text-sm text-txt/40">5 min read</p>
        </div>
      </section>

      <section className="px-6 sm:px-8 pb-20 relative">
        <div className="max-w-[680px] mx-auto space-y-6">
          {STEPS.map((step, i) => (
            <div
              key={i}
              className="border-b border-bdr pb-5"
            >
              <div className="flex items-start gap-4 mb-4">
                <span className="font-sans text-sm text-txt flex-shrink-0 w-6 pt-1">{String(i + 1).padStart(2, '0')}</span>
                <div>
                  <h2 className="text-lg font-semibold text-txt">{step.title}</h2>
                  <p className="text-sm text-txt/60 leading-relaxed mt-1.5">{step.description}</p>
                </div>
              </div>
              <div className="ml-10 grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="bg-surface-hover dark:bg-overlay/[0.03] border border-bdr border-t-2 border-t-muted px-5 py-3">
                  <p className="font-sans text-caption text-muted mb-1.5">Before</p>
                  <p className="text-sm text-txt/60 italic leading-relaxed">{step.before}</p>
                </div>
                <div className="bg-white dark:bg-surface border border-bdr border-t-2 border-t-txt px-5 py-3">
                  <p className="font-sans text-caption text-txt mb-1.5">After</p>
                  <p className="text-sm text-txt/60 leading-relaxed">{step.after}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="px-6 sm:px-8 py-16 border-t border-bdr">
        <div className="max-w-5xl mx-auto">
          <div className="max-w-[680px] mb-8">
            <h2 className="font-semibold text-2xl text-txt mb-2">Apply all 5 steps instantly</h2>
            <p className="font-sans text-small text-muted leading-[1.8]">Paste your email draft below. The agent handles the rewrite and checks that nothing you said was dropped.</p>
          </div>
          <div>
            <EmbeddedWorkspace surface="tool" preset={{ intent: 'formal' }} />
          </div>
        </div>
      </section>

      <RelatedTools current="/blog/email-rewrite-checklist" />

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
