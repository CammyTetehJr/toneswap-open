import { useState } from 'react'
import { Helmet } from 'react-helmet-async'
import { Link } from 'react-router-dom'
import { CaretDown, ArrowRight } from '@phosphor-icons/react'
import EmbeddedWorkspace from '../../components/workspace/EmbeddedWorkspace'
import Footer from '../../components/Footer'
import RelatedTools from '../../components/RelatedTools'
import BlogBreadcrumb from '../../components/BlogBreadcrumb'
import FaqSchema from '../../components/FaqSchema'
import { SITE_URL } from '../../lib/site'

const DIMENSIONS = [
  {
    spectrum: 'Formal ↔ Casual',
    formal: 'I am writing to inform you that the quarterly review has been rescheduled to March 28th.',
    casual: 'Heads up, the quarterly review got moved to March 28th.',
    tip: 'Contractions, shorter sentences, and first-person pronouns make text more casual. Removing them makes it more formal.',
  },
  {
    spectrum: 'Confident ↔ Tentative',
    formal: 'I recommend we proceed with option B.',
    casual: 'I was wondering if maybe we could possibly consider option B?',
    tip: 'Hedge words (maybe, perhaps, sort of, I think) make writing tentative. Cut them for confidence. Add them deliberately when genuine uncertainty matters.',
  },
  {
    spectrum: 'Warm ↔ Neutral',
    formal: 'Great work on the presentation! The client loved it.',
    casual: 'The presentation has been reviewed. The client responded favorably.',
    tip: 'Exclamation marks, emotional words (great, loved, excited), and direct praise add warmth. Removing them creates professional distance.',
  },
  {
    spectrum: 'Concise ↔ Detailed',
    formal: 'Ship by Friday.',
    casual: 'To ensure we meet the client deadline of April 2nd, I would like the team to complete and ship the updated feature set no later than end of day Friday, March 28th.',
    tip: 'Concise is not always better. Use detail when the reader needs context. Use brevity when the action is clear.',
  },
]

const TONE_MAP = [
  { situation: 'Replying to your manager', tone: 'Formal', why: 'Clear, professional, no filler' },
  { situation: 'Messaging a teammate on Slack', tone: 'Friendly and brief', why: 'Casual, concise, human' },
  { situation: 'Writing a project summary', tone: 'Plain', why: 'Jargon-free, easy to skim' },
  { situation: 'Submitting a research paper', tone: 'Academic', why: 'Structured, formal, evidence-based' },
  { situation: 'Drafting a blog post', tone: 'Conversational', why: 'Engaging, conversational, punchy' },
  { situation: 'Sending a cold email', tone: 'Persuasive', why: 'Persuasive, action-oriented, tight' },
  { situation: 'Writing a class essay', tone: 'Academic but readable', why: 'Clear claim, evidence, academic but readable' },
]

const FAQS = [
  {
    q: 'What is tone in writing?',
    a: 'Tone is how your writing sounds to the reader. The same information can sound formal, casual, confident, or tentative depending on word choice, sentence length, and structure. Tone is separate from content: you can change how something sounds without changing what it says.',
  },
  {
    q: 'How do I know which tone to use?',
    a: 'Ask two questions: Who is reading this? What do I want them to do? A cold email to a CEO needs a persuasive tone. A Slack message to your teammate needs a friendly, brief one. Match the tone to the reader and the outcome.',
  },
  {
    q: 'Can I change tone without changing meaning?',
    a: 'Yes. That is exactly what a tone changer does. "We need to discuss the budget" and "Hey, can we chat about the budget?" say the same thing in different tones. ToneSwap handles this automatically.',
  },
  {
    q: 'What if my writing has no clear tone?',
    a: 'That is common with AI-generated text or first drafts. Paste it into ToneSwap\'s free email tone checker to see how it comes across, then pick the tone that matches your intent and rewrite.',
  },
]

export default function ChangeToneGuide() {
  const [openFaq, setOpenFaq] = useState<number | null>(null)

  return (
    <div className="min-h-screen">
      <Helmet>
        <title>How to Change the Tone of Your Writing: A Complete Guide | ToneSwap</title>
        <meta name="description" content="Learn the 4 dimensions of writing tone: formal vs casual, confident vs tentative, warm vs neutral, concise vs detailed. See examples and fix your tone instantly." />
        <link rel="canonical" href={`${SITE_URL}/blog/change-tone-guide`} />
        <script type="application/ld+json">{JSON.stringify({
          '@context': 'https://schema.org',
          '@type': 'Article',
          headline: 'How to Change the Tone of Your Writing: A Complete Guide',
          description: 'Learn the 4 dimensions of writing tone: formal vs casual, confident vs tentative, warm vs neutral, concise vs detailed. See examples and fix your tone instantly.',
          datePublished: '2026-03-22',
          dateModified: '2026-03-22',
          url: `${SITE_URL}/blog/change-tone-guide`,
          author: { '@type': 'Organization', name: 'ToneSwap', url: SITE_URL },
          publisher: { '@type': 'Organization', name: 'ToneSwap', url: SITE_URL },
        })}</script>
      </Helmet>
      <BlogBreadcrumb current="How to Change the Tone of Your Writing" />

      <div className="hidden sm:block fixed inset-0 pointer-events-none overflow-hidden">
      </div>

      <section className="pt-32 pb-16 px-6 sm:px-8 relative">
        <div className="max-w-[680px] mx-auto">
          <div className="font-sans text-caption text-txt mb-5">
            Writing guide
          </div>
          <h1 className="text-heading sm:text-display font-semibold text-txt mb-5">
            How to change the tone of{' '}
            your writing
          </h1>
          <p className="text-body text-txt/60 max-w-[680px] mb-4 leading-[1.9]">
            Tone is not about what you say. It is about how it sounds when the reader hears it. This guide breaks down the 4 dimensions of writing tone with before-and-after examples for each.
          </p>
          <p className="text-sm text-txt/40">5 min read</p>
        </div>
      </section>

      {/* Tone dimensions */}
      <section className="px-6 sm:px-8 pb-20 relative">
        <div className="max-w-[680px] mx-auto space-y-6">
          {DIMENSIONS.map((d, i) => (
            <div
              key={i}
              className="border-b border-bdr pb-5"
            >
              <h2 className="text-lg font-semibold text-txt mb-4">{d.spectrum}</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
                <div className="bg-surface-hover dark:bg-overlay/[0.03] border border-bdr border-t-2 border-t-muted px-5 py-3">
                  <p className="font-sans text-caption text-muted mb-1.5">One end</p>
                  <p className="text-sm text-txt/60 leading-relaxed">{d.formal}</p>
                </div>
                <div className="bg-white dark:bg-surface border border-bdr border-t-2 border-t-txt px-5 py-3">
                  <p className="font-sans text-caption text-txt mb-1.5">Other end</p>
                  <p className="text-sm text-txt/60 leading-relaxed">{d.casual}</p>
                </div>
              </div>
              <p className="text-sm text-txt/60 leading-relaxed"><span className="text-txt/60 font-medium">How to shift:</span> {d.tip}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Tone map */}
      <section className="px-6 sm:px-8 py-20 relative">
        <div className="max-w-[680px] mx-auto">
          <div className="mb-8">
            <h2 className="font-semibold text-2xl text-txt mb-2">Which tone for which situation?</h2>
            <p className="font-sans text-small text-muted leading-[1.8]">A quick reference for picking a tone. Not sure how your draft reads now? Run it through the <Link to="/email-tone-checker" className="text-txt underline underline-offset-4">email tone checker</Link> first.</p>
          </div>
          <div className="border border-bdr">
            <div className="grid grid-cols-[1fr_100px_1fr] sm:grid-cols-[1fr_120px_1fr] border-b border-bdr/5">
              <div className="px-5 py-3 text-xs font-semibold text-txt/40">Situation</div>
              <div className="px-3 py-3 text-xs font-semibold text-txt/50">Tone</div>
              <div className="px-3 py-3 text-xs font-semibold text-txt/40">Why</div>
            </div>
            {TONE_MAP.map((row, i) => (
              <div key={i} className={`grid grid-cols-[1fr_100px_1fr] sm:grid-cols-[1fr_120px_1fr] ${i < TONE_MAP.length - 1 ? 'border-b border-bdr/5' : ''}`}>
                <div className="px-5 py-3 text-sm text-txt/60">{row.situation}</div>
                <div className="px-3 py-3 text-sm text-txt/70 font-medium">{row.tone}</div>
                <div className="px-3 py-3 text-sm text-txt/60">{row.why}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="px-6 sm:px-8 py-16 border-t border-bdr">
        <div className="max-w-5xl mx-auto">
          <div className="max-w-[680px] mb-8">
            <h2 className="font-semibold text-2xl text-txt mb-2">Try changing the tone now</h2>
            <p className="font-sans text-small text-muted leading-[1.8]">Paste any text and pick a tone. See how the same message sounds in a completely different style.</p>
          </div>
          <div>
            <EmbeddedWorkspace surface="tool" preset={{ intent: 'formal' }} />
          </div>
        </div>
      </section>

      <RelatedTools current="/blog/change-tone-guide" />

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
