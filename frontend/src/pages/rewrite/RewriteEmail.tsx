import ToolPageLayout from '../../components/ToolPageLayout'
import { SITE_URL } from '../../lib/site'

const FAQS = [
  { q: 'What kinds of emails does this work for?', a: 'Any email. Client follow-ups, cold outreach, salary negotiations, apology emails, meeting requests, rejection emails, thank-you notes. Paste your draft and pick a tone.' },
  { q: 'Will it change what I am trying to say?', a: 'No. The meaning stays the same. Only the wording, tone, and structure change to match your chosen style.' },
  { q: 'Can it learn how I write emails?', a: 'Yes. Sign up and add samples of your own writing. ToneSwap builds a voice profile so every rewrite sounds like you, not generic AI.' },
  { q: 'Is it free?', a: 'Yes. Free without an account. Sign up for 5 free rewrites every day, no credit card needed.' },
]

export default function RewriteEmail() {
  return (
    <ToolPageLayout
      seo={{
        title: 'Email Rewriter | Fix the Tone of Any Email in Seconds | ToneSwap',
        description: `Paste your email draft and get a polished version in seconds. Make it friendlier, more formal or shorter, or say what you want. Sounds like you, not AI. Free to try.`,
        canonical: `${SITE_URL}/rewrite/email`,
      }}
      label="Email rewriter"
      headline={<>Rewrite any email{' '}in the right tone</>}
      subtitle="Too blunt? Too wordy? Too passive? Paste your draft and get a version that says what you mean, the way you want to say it."
      preset={{ intent: 'formal' }}
      steps={[
        { title: 'Paste your email draft', desc: 'Drop in your rough email. Messy, too long, too blunt. Does not matter.' },
        { title: 'Pick the right tone', desc: 'Polish, Friendlier, Formal or Shorter, or tell the agent what you want in your own words.' },
        { title: 'Copy and send', desc: 'Get a polished version ready to paste into Gmail, Outlook, or any email client.' },
      ]}
      faqs={FAQS}
      relatedToolsCurrent="/rewrite/email"
    />
  )
}
