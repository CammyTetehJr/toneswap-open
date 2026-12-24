import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import ToolPageLayout from '../components/ToolPageLayout'
import GuideSection from '../components/GuideSection'
import { SITE_URL } from '../lib/site'

const USE_CASES = [
  { before: 'Too blunt', after: 'Diplomatic', example: 'Turn a harsh message into a professional request that gets the same result without burning bridges.' },
  { before: 'Too formal', after: 'Conversational', example: 'Take stiff corporate copy and make it sound like a real person wrote it.' },
  { before: 'Too wordy', after: 'Concise', example: 'Cut the filler from a long paragraph and get the same point across in fewer words.' },
  { before: 'Too casual', after: 'Professional', example: 'Turn a rough draft into something you can send to a client or manager.' },
]

// Hand-written examples to illustrate each style.
const DRAFT = "hey, i need the q3 numbers by friday or we cant send the deck to the client. let me know"

const EXAMPLES = [
  { style: 'Formal', text: 'Hi Sam, could you send me the Q3 numbers by Friday? We need them before the deck goes to the client. Thanks.' },
  { style: 'Friendlier', text: 'Hey, can you get me the Q3 numbers by Friday? Need them for the client deck. Thanks!' },
  { style: 'Shorter', text: "Please send the Q3 numbers by Friday. We can't send the client deck without them." },
  { style: 'Persuasive', text: 'Getting the Q3 numbers by Friday lets us send the client a complete deck on time. Can you make that work?' },
]

// The workspace's actions, plus anything else in words.
const STYLES = [
  { style: 'Formal', use: 'Messages to a manager, client or another team. Clear, polite and to the point.' },
  { style: 'Friendlier', use: 'Slack, Teams and short replies to people you work with every day. Warm, casual and brief.' },
  { style: 'Shorter', use: 'Anything that has to be understood fast: instructions, updates, summaries. No filler, no jargon.' },
  { style: 'Polish', use: 'When the tone is already right: fixes spelling, grammar and punctuation and changes nothing else.' },
  { style: 'Anything else, in your words', use: 'Tell the agent what you want, like "make it persuasive" for a pitch or a cold email, or "say no politely".' },
]

const LEVERS: { title: string; body: ReactNode }[] = [
  {
    title: 'Lead with the point',
    body: <>Apologies and warm-up sentences before a request make it sound unsure. "I'm so sorry to bother you, but I was wondering if you could..." becomes "Could you...". Moving the ask to the front is often the whole change.</>,
  },
  {
    title: 'Choose plainer or more precise words',
    body: <>Everyday words ("use", "help", "start") feel warmer and more direct. Precise or formal words ("utilize", "facilitate", "commence") feel distant. Most work writing gets better when it moves toward the everyday end.</>,
  },
  {
    title: 'Change the sentence length',
    body: <>Short sentences read as confident and urgent. Longer sentences with context read as softer and more considered. A firm message is usually three short sentences, not one long one.</>,
  },
  {
    title: 'Add or remove softeners',
    body: <>"Please", "could you", "I think" and "just" soften a message. Add them when you sound curt; remove them when you sound timid. Our guides on <Link to="/blog/soften-blunt-message" className="text-txt underline underline-offset-4">softening a blunt message</Link> and <Link to="/blog/confident-emails" className="text-txt underline underline-offset-4">sounding confident without being demanding</Link> go through both directions.</>,
  },
  {
    title: 'Watch the punctuation',
    body: <>Exclamation marks read as enthusiastic in a quick reply and anxious in a work email. One at most in anything formal. Ellipses can read as passive-aggressive; a full stop is safer.</>,
  },
  {
    title: 'Use contractions on purpose',
    body: <>"I'm", "can't" and "we'll" sound relaxed and human. "I am", "cannot" and "we will" sound formal. Switching between them changes the tone more than most people expect.</>,
  },
]

function ToneGuide() {
  return (
    <>
      <GuideSection title="One message, four tones" intro="The same rough draft, rewritten for four different readers. The facts stay the same; the impression changes.">
        <div className="py-5 border-b border-bdr">
          <p className="font-sans text-caption text-muted mb-2">The draft</p>
          <p className="font-sans text-small text-txt/80 leading-[1.7]">{DRAFT}</p>
        </div>
        {EXAMPLES.map(e => (
          <div key={e.style} className="py-5 border-b border-bdr last:border-0">
            <p className="font-sans text-caption text-muted mb-2">{e.style}</p>
            <p className="font-sans text-small text-txt leading-[1.7]">{e.text}</p>
          </div>
        ))}
      </GuideSection>

      <GuideSection title="The tones and when to use them" intro="Pick the tone by who is reading and what you need from them, not by how formal you feel like being.">
        <dl>
          {STYLES.map(s => (
            <div key={s.style} className="py-4 border-b border-bdr last:border-0">
              <dt className="font-semibold text-base text-txt mb-1">{s.style}</dt>
              <dd className="font-sans text-small text-muted leading-[1.7]">{s.use}</dd>
            </div>
          ))}
        </dl>
      </GuideSection>

      <GuideSection
        title="How to change the tone of your writing yourself"
        intro={<>Six things decide how a message sounds. Change one or two and the tone follows. For the full method, read <Link to="/blog/change-tone-guide" className="text-txt underline underline-offset-4">how to change the tone of your writing</Link>.</>}
      >
        {LEVERS.map(l => (
          <div key={l.title} className="py-5 border-b border-bdr last:border-0">
            <h3 className="font-semibold text-base text-txt mb-1">{l.title}</h3>
            <p className="font-sans text-small text-muted leading-[1.7]">{l.body}</p>
          </div>
        ))}
      </GuideSection>

      <GuideSection title="Change the tone, keep your voice">
        <div className="space-y-4 font-sans text-small text-muted leading-[1.8]">
          <p>
            Most tone changers give everyone the same result, so a rewrite can sound right and still not sound like you. ToneSwap can learn how you write from a few emails you paste in: your sentence length, the words you use, how you open and close. Every tone change then keeps those habits.
          </p>
          <p>
            Not sure how a draft sounds now? Run it through the{' '}
            <Link to="/email-tone-checker" className="text-txt underline underline-offset-4">email tone checker</Link> first.
            Read <Link to="/rewrite-in-my-voice" className="text-txt underline underline-offset-4">how voice matching works</Link>.
          </p>
        </div>
      </GuideSection>
    </>
  )
}

const FAQS = [
  { q: 'How do I change the tone of my writing?', a: 'Decide who is reading and how you want to come across, then adjust three things: word choice (everyday words feel warmer, precise ones feel formal), sentence length (short and direct reads as confident), and softeners like please, could you and thanks. Or paste your text above, pick a tone, and ToneSwap rewrites it while keeping your meaning and checks that your names, dates and numbers survived.' },
  { q: 'What is a tone changer?', a: 'A tone changer rewrites your text to match a different communication style without changing what it says. You pick the tone and the tool adjusts vocabulary, sentence structure, and register.' },
  { q: 'Does changing the tone change the meaning?', a: 'It should not. ToneSwap keeps your facts, names, dates and requests, and changes how they are said. Read the result before you send it, especially when you shorten a message.' },
  { q: 'How is this different from a paraphraser?', a: 'A paraphraser rewords text. A tone changer targets the style and register. A formal and a friendly version of the same message use different vocabulary, formality and structure.' },
  { q: 'Can it learn how I write?', a: 'Yes. Paste samples of your own writing. ToneSwap builds a voice profile and applies your personal style to every rewrite.' },
  { q: 'What tones are available?', a: 'Four one-click tones: Polish, Friendlier, Formal and Shorter. For anything else, tell the agent in your own words, like "make it persuasive" or "say no politely".' },
  { q: 'Is it free?', a: 'Yes. Free without an account. Sign up for 5 free tone changes every day, no credit card needed.' },
]

export default function ToneChanger() {
  return (
    <ToolPageLayout
      seo={{
        title: 'Tone Changer: Change the Tone of Any Text, Free | ToneSwap',
        description: 'Change the tone of your writing in seconds. Paste an email or message, pick friendly, firm, formal or plain, and get a rewrite that keeps your meaning.',
        canonical: `${SITE_URL}/tone-changer`,
      }}
      label="Tone changer"
      headline={<>Change the tone of{' '}any text</>}
      subtitle="Too blunt? Too formal? Too wordy? Paste your text, pick the tone you want, and get a rewrite that says the same thing differently."
      steps={[
        { title: 'Paste your text', desc: 'Drop in any writing you want to change the tone of.' },
        { title: 'Pick a tone', desc: 'Polish, Friendlier, Formal or Shorter, or tell the agent what you want in your own words.' },
        { title: 'Copy the result', desc: 'Get a rewrite with the same meaning but a completely different tone.' },
      ]}
      preset={{ intent: 'formal' }}
      useCases={USE_CASES}
      useCasesTitle="When to change your tone"
      useCasesSubtitle="Real scenarios where a tone change makes the difference."
      guide={<ToneGuide />}
      faqs={FAQS}
      relatedToolsCurrent="/tone-changer"
    />
  )
}
