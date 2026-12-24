import { Link } from 'react-router-dom'
import ToolPageLayout from '../components/ToolPageLayout'
import ToneCheckTool from '../components/ToneCheckTool'
import GuideSection from '../components/GuideSection'
import { SITE_URL } from '../lib/site'

const USE_CASES = [
  { before: 'Apologetic', after: 'Confident', example: 'Spot the "sorry to bother you" and "just checking in" that bury your request.' },
  { before: 'Blunt', after: 'Direct and kind', example: 'See when a short reply will read as annoyed, before your manager does.' },
  { before: 'Vague', after: 'Clear ask', example: 'Find out whether the reader can tell what you need from them, and by when.' },
  { before: 'Long', after: 'Easy to answer', example: 'Know when the point is hiding in paragraph three.' },
]

const SIGNALS = [
  { name: 'How it reads', body: 'One sentence on how the email will land with the person receiving it, and the one thing that most affects that.' },
  { name: 'Issues', body: 'Up to three specific problems, quoting your own words, such as an apology before the ask or a missing deadline.' },
  { name: 'Apologies and hedges', body: 'Counts of "sorry", "just", "I was wondering" and similar softeners. One is polite; several make you sound unsure.' },
  { name: 'Sentence length and length', body: 'Long sentences and long emails hide the point. The checker flags both.' },
  { name: 'Where your question is', body: 'A question near the end of a long email is easy to miss. Leading with it makes it easier to answer.' },
  { name: 'Exclamation marks', body: 'Friendly in a chat, anxious in a work email when there is more than one.' },
]

const PROBLEMS = [
  { title: 'Burying the ask under apologies', before: "I'm so sorry to bother you, I know you're busy, but I was wondering if you might have a moment to look at the proposal?", after: 'Could you review the proposal by Thursday?' },
  { title: 'Sounding curt when you meant efficient', before: 'Need the numbers today.', after: 'Could you send the numbers today? I need them for the 4pm call.' },
  { title: 'No clear ask at all', before: 'Just wanted to share the draft with you, let me know your thoughts whenever.', after: 'Here is the draft. Could you tell me by Friday whether the pricing section works?' },
]

function ToneGuide() {
  return (
    <>
      <GuideSection title="What the checker looks at" intro="A read of how the email lands, plus signals counted from your text, so you can see what causes it.">
        <dl>
          {SIGNALS.map(s => (
            <div key={s.name} className="py-4 border-b border-bdr last:border-0">
              <dt className="font-semibold text-base text-txt mb-1">{s.name}</dt>
              <dd className="font-sans text-small text-muted leading-[1.7]">{s.body}</dd>
            </div>
          ))}
        </dl>
      </GuideSection>

      <GuideSection title="Three tone problems in work emails" intro="The ones the checker catches most often, with a version that keeps the meaning and fixes the tone.">
        {PROBLEMS.map(p => (
          <div key={p.title} className="py-5 border-b border-bdr last:border-0">
            <h3 className="font-semibold text-base text-txt mb-3">{p.title}</h3>
            <p className="font-sans text-caption text-muted mb-1">Before</p>
            <p className="font-sans text-small text-txt/70 leading-[1.7] mb-3">{p.before}</p>
            <p className="font-sans text-caption text-muted mb-1">After</p>
            <p className="font-sans text-small text-txt leading-[1.7]">{p.after}</p>
          </div>
        ))}
      </GuideSection>

      <GuideSection title="Check the tone, then change it">
        <div className="space-y-4 font-sans text-small text-muted leading-[1.8]">
          <p>
            The checker tells you how an email will come across. To change it, use the{' '}
            <Link to="/tone-changer" className="text-txt underline underline-offset-4">tone changer</Link>, or open the email in your
            workspace, where ToneSwap rewrites it in your own voice and checks that the names, dates, numbers and questions in your draft are still there.
          </p>
          <p>
            For more on what makes an email sound unsure or blunt, read{' '}
            <Link to="/blog/confident-emails" className="text-txt underline underline-offset-4">email phrases that sound confident</Link> and{' '}
            <Link to="/blog/soften-blunt-message" className="text-txt underline underline-offset-4">how to soften a blunt message</Link>.
          </p>
        </div>
      </GuideSection>
    </>
  )
}

const FAQS = [
  { q: 'What is an email tone checker?', a: 'A tool that tells you how an email will come across to the person who receives it, before you send it: warm, apologetic, blunt, vague or confident, and what in your wording causes that.' },
  { q: 'Is it free?', a: 'Yes. You can check emails without an account, and it does not use any of your daily rewrites.' },
  { q: 'Do you store my email?', a: 'No. The email is sent to our AI provider, Anthropic, to assess it, and nothing is saved on our side. The page is also kept out of our session recordings.' },
  { q: 'How does it decide the tone?', a: 'An AI model reads the email the way a recipient would and says how it lands. The counts, such as apologies, hedges and sentence length, come straight from your text, so they are the same every time.' },
  { q: 'Can it fix the tone for me?', a: 'Yes. Click "Fix it in your voice" to open the email in your workspace, where ToneSwap rewrites it in your own writing style. Or use the tone changer to switch to a different tone.' },
]

export default function EmailToneChecker() {
  return (
    <ToolPageLayout
      seo={{
        title: 'Email Tone Checker: See How Your Email Sounds | ToneSwap',
        description: 'Check the tone of your email before you send it. Free, no sign-up: see how it comes across, what makes it sound unsure or blunt, and what to change first.',
        canonical: `${SITE_URL}/email-tone-checker`,
      }}
      label="Email tone checker"
      headline={<>Check the tone of your email{' '}before you send it</>}
      subtitle="Paste an email and see how it will come across: apologetic, blunt, vague or just right, what in your wording causes it, and what to change first."
      customEditor={<ToneCheckTool />}
      steps={[
        { title: 'Paste your email', desc: 'The draft you are about to send, up to 500 words.' },
        { title: 'See how it reads', desc: 'How it will land, the specific problems, and the signals behind them.' },
        { title: 'Fix what matters', desc: 'Rewrite it in your own voice, or change the tone, in one click.' },
      ]}
      useCases={USE_CASES}
      useCasesTitle="What it catches"
      useCasesSubtitle="The tone problems that make emails get ignored or misread."
      guide={<ToneGuide />}
      faqs={FAQS}
      relatedToolsCurrent="/email-tone-checker"
    />
  )
}
