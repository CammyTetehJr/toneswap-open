import ToolPageLayout from '../../components/ToolPageLayout'
import { SITE_URL } from '../../lib/site'

const FAQS = [
  { q: 'What makes a good cold email?', a: 'Short, specific, and focused on the reader. No filler, no "I hope this finds you well." ToneSwap strips the bloat and tightens your message so it gets read.' },
  { q: 'Which tone works best for cold outreach?', a: 'Formal for enterprise prospects and investors. Friendlier if you want it to feel like a casual introduction, not a sales pitch. For a harder sell, tell the agent "make it persuasive".' },
  { q: 'Will it sound like a template?', a: 'No. ToneSwap learns your writing style. Add samples of your own writing and every rewrite uses your vocabulary and rhythm. Recipients can tell when an email was written by a real person.' },
  { q: 'Is it free?', a: 'Yes. Free without an account. Sign up for 5 free rewrites every day, no credit card needed.' },
]

export default function RewriteColdEmail() {
  return (
    <ToolPageLayout
      seo={{
        title: 'Cold Email Rewriter | Write Outreach That Gets Replies | ToneSwap',
        description: 'Rewrite your cold email to sound natural, confident, and concise. Paste your draft, pick a tone, and get a version that actually gets replies. Free to try.',
        canonical: `${SITE_URL}/rewrite/cold-email`,
      }}
      label="Cold email rewriter"
      headline={<>Cold emails that{' '}actually get replies</>}
      subtitle="Your outreach is too long, too generic, or too salesy. Paste it in and get a version that sounds human, gets to the point, and earns a reply."
      preset={{ intent: 'formal', recipient: 'client' }}
      steps={[
        { title: 'Paste your outreach', desc: 'Drop in your cold email draft. Even a rough outline or bullet points work.' },
        { title: 'Pick the right tone', desc: 'Formal for corporate prospects, Friendlier for warm leads, or tell the agent "make it persuasive".' },
        { title: 'Send with confidence', desc: 'Get a version that reads naturally, gets to the point, and is ready to send.' },
      ]}
      faqs={FAQS}
      relatedToolsCurrent="/rewrite/cold-email"
    />
  )
}
