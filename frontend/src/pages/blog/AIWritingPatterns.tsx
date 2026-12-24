import { useState } from 'react'
import { Helmet } from 'react-helmet-async'
import EmbeddedWorkspace from '../../components/workspace/EmbeddedWorkspace'
import Footer from '../../components/Footer'
import RelatedTools from '../../components/RelatedTools'
import BlogBreadcrumb from '../../components/BlogBreadcrumb'
import FaqSchema from '../../components/FaqSchema'
import { SITE_URL } from '../../lib/site'

const PATTERNS = [
  {
    tell: 'Overuse of "It is important to note"',
    example: 'It is important to note that effective communication plays a pivotal role in achieving desired results.',
    fix: 'Cut the throat-clearing. Start with your actual point. AI loves preamble. Humans don\'t.',
  },
  {
    tell: 'Every paragraph starts with a transition word',
    example: 'Furthermore, the adoption of data-driven methodologies enables teams to make informed decisions. Moreover, this approach facilitates better resource allocation. Additionally, it improves overall outcomes.',
    fix: 'Vary your openings. Drop "Furthermore" and "Moreover" entirely. If the logic flows, you don\'t need a signpost every sentence.',
  },
  {
    tell: 'Identical sentence length throughout',
    example: 'The project requires careful planning. The team needs proper resources. The timeline should be realistic. The stakeholders must be informed.',
    fix: 'Mix it up. A short sentence after a long one creates rhythm. That\'s how people actually write.',
  },
  {
    tell: 'Abstract nouns instead of verbs',
    example: 'The implementation of comprehensive frameworks is essential for the optimization of organizational effectiveness.',
    fix: 'Say what you mean: "We need a clear plan to work better." AI hides behind abstractions. Humans use verbs.',
  },
  {
    tell: 'Hedging with "arguably" and "it could be said"',
    example: 'It could be argued that this approach is arguably the most effective methodology for addressing the challenges at hand.',
    fix: 'Pick a position. "This works best because..." is clearer and more human than double-hedging.',
  },
  {
    tell: 'Lists of exactly three examples',
    example: 'This improves efficiency, productivity, and overall performance.',
    fix: 'AI defaults to triads. Sometimes two examples are enough. Sometimes you need four. Match the content, not a pattern.',
  },
  {
    tell: 'Closing with a call to reflection',
    example: 'As we move forward, it is crucial that we embrace these changes and work together toward a brighter future.',
    fix: 'End with something specific. "Let\'s review the draft by Friday" beats a vague inspirational closer every time.',
  },
]

const FAQS = [
  { q: 'Can AI detectors actually tell?', a: 'AI detectors are unreliable and produce false positives regularly. But humans can often spot AI writing by feel. The patterns above are what makes AI text feel "off" to readers, even if they can\'t name why.' },
  { q: 'What is the fastest way to humanize AI text?', a: 'Paste it into ToneSwap and pick Friendlier or Shorter. Both strip out the formal patterns, hedging, and abstract language that make AI writing obvious.' },
  { q: 'Should I stop using AI to write?', a: 'No. AI is great for getting a first draft down fast. The problem is publishing that draft without editing it into your own voice. Use AI for speed, then rewrite for voice.' },
  { q: 'Does ToneSwap make AI text undetectable?', a: 'ToneSwap rewrites text in your personal style, which naturally removes AI patterns. But the goal is not to "trick" detectors. It is to make your writing sound like you, whether you started with AI or not.' },
]

export default function AIWritingPatterns() {
  const [openFaq, setOpenFaq] = useState<number | null>(null)

  return (
    <div className="min-h-screen">
      <Helmet>
        <title>7 AI Writing Patterns Your Readers Can Spot (And How to Fix Them) | ToneSwap</title>
        <meta name="description" content="Learn to identify the 7 most common AI writing tells: overuse of transitions, identical sentence lengths, abstract nouns, and more. Fix them instantly with ToneSwap." />
        <link rel="canonical" href={`${SITE_URL}/blog/ai-writing-patterns`} />
        <script type="application/ld+json">{JSON.stringify({
          '@context': 'https://schema.org',
          '@type': 'Article',
          headline: '7 AI Writing Patterns Your Readers Can Spot (And How to Fix Them)',
          description: 'Learn to identify the 7 most common AI writing tells: overuse of transitions, identical sentence lengths, abstract nouns, and more. Fix them instantly with ToneSwap.',
          datePublished: '2026-03-22',
          dateModified: '2026-03-22',
          url: `${SITE_URL}/blog/ai-writing-patterns`,
          author: { '@type': 'Organization', name: 'ToneSwap', url: SITE_URL },
          publisher: { '@type': 'Organization', name: 'ToneSwap', url: SITE_URL },
        })}</script>
      </Helmet>
      <BlogBreadcrumb current="7 AI Writing Patterns" />

      {/* Hero */}
      <section className="pt-28 sm:pt-32 pb-16 px-6 sm:px-8">
        <div className="max-w-[680px] mx-auto">
          <p className="font-sans text-caption text-txt mb-5">
            AI writing guide
          </p>
          <h1 className="text-heading sm:text-display font-semibold text-txt mb-5">
            7 AI writing patterns your readers{' '}
            can spot
          </h1>
          <p className="text-body text-txt/60 max-w-[680px] mb-4 leading-[1.9]">
            AI-generated text has tells. Not the kind detectors flag, but the kind that makes your reader think "this sounds like ChatGPT." Here are the 7 most common patterns and how to fix each one.
          </p>
          <p className="font-sans text-caption text-muted">5 min read</p>
        </div>
      </section>

      {/* Patterns */}
      <section className="px-6 sm:px-8 pb-16">
        <div className="max-w-[680px] mx-auto space-y-8">
          {PATTERNS.map((p, i) => (
            <div
              key={i}
              className="border-b border-bdr pb-6"
            >
              <div className="flex items-start gap-4 mb-4">
                <span className="font-sans text-sm text-txt flex-shrink-0 w-6 pt-1">{String(i + 1).padStart(2, '0')}</span>
                <h2 className="font-semibold text-lg text-txt">{p.tell}</h2>
              </div>
              <div className="ml-10 space-y-4">
                <div className="bg-surface-hover dark:bg-overlay/[0.03] border-l-[3px] border-l-bdr-strong pl-5 py-3">
                  <p className="font-sans text-caption text-muted mb-1.5">AI wrote this</p>
                  <p className="text-sm text-txt/60 italic leading-relaxed">{p.example}</p>
                </div>
                <p className="text-body text-txt/60 leading-[1.9]"><span className="text-txt font-medium">Fix:</span> {p.fix}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* CTA + Tool */}
      <section className="px-6 sm:px-8 py-16 border-t border-bdr">
        <div className="max-w-5xl mx-auto">
          <div className="max-w-[680px] mb-8">
            <h2 className="font-semibold text-2xl text-txt mb-2">Fix all 7 patterns instantly</h2>
            <p className="font-sans text-small text-muted leading-[1.8]">Paste your AI-generated text below. Pick Shorter or Friendlier to strip out the robot voice.</p>
          </div>
          <div>
            <EmbeddedWorkspace surface="tool" preset={{ intent: 'shorter' }} />
          </div>
        </div>
      </section>

      <RelatedTools current="/blog/ai-writing-patterns" />

      {/* FAQ */}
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
                  <button
                    onClick={() => setOpenFaq(openFaq === i ? null : i)}
                    className="w-full flex items-center justify-between gap-6 py-5 text-left group"
                  >
                    <span className="font-sans text-small text-txt/80 group-hover:text-txt transition-colors duration-150">{faq.q}</span>
                    <span className="flex-shrink-0 font-sans text-muted text-lg leading-none">
                      +
                    </span>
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
