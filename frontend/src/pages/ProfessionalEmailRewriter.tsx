import ToolPageLayout from '../components/ToolPageLayout'
import { SITE_URL } from '../lib/site'

const FAQS = [
  { q: 'Does it work on any kind of email?', a: 'Yes. Salary negotiation, client follow-ups, cold outreach, apology emails, meeting requests. Paste any draft and it will clean it up.' },
  { q: 'Will it change what I am trying to say?', a: 'No. The message stays the same. Tone and word choice are adjusted for a professional context.' },
  { q: 'Can I use it for other writing, not just emails?', a: 'Yes. Reports, Slack messages, cover letters, LinkedIn messages. Anything that needs to sound more professional.' },
  { q: 'Is it free?', a: 'Yes. Free without an account. Sign up for 5 free rewrites every day, no credit card needed.' },
]

export default function ProfessionalEmailRewriter() {
  return (
    <ToolPageLayout
      seo={{
        title: 'Professional Email Rewriter | Polish Any Email Draft | ToneSwap',
        description: 'Paste your rough email draft and get a clear, professional version in seconds. Fix tone, tighten sentences, and sound confident. Free to try, no sign-up needed.',
        canonical: `${SITE_URL}/professional-email-rewriter`,
      }}
      label="Email rewriter"
      headline={<>Rewrite any email into{' '}clean, professional copy</>}
      subtitle="Paste your rough draft and get a polished, confident version ready to send. No filler words, no awkward phrasing, no second-guessing."
      preset={{ intent: 'formal' }}
      steps={[
        { title: 'Paste your draft', desc: 'Add your rough email, no matter how informal or unpolished it is.' },
        { title: 'Formal is already selected', desc: 'Press Run. The agent reads your draft, makes a plan and rewrites it, and you see every change.' },
        { title: 'Copy and send', desc: 'Paste the result into your email client. No editing needed.' },
      ]}
      faqs={FAQS}
      relatedToolsCurrent="/professional-email-rewriter"
    />
  )
}
