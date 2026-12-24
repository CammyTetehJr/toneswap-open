import ToolPageLayout from '../../components/ToolPageLayout'
import { SITE_URL } from '../../lib/site'

const FAQS = [
  { q: 'Will it sound like every other AI cover letter?', a: 'No. ToneSwap learns your writing style from samples you provide. The output uses your vocabulary and rhythm, not generic AI phrasing. Add writing samples to make it sound like you.' },
  { q: 'Which tone should I use?', a: 'Formal for corporate and finance roles. Friendlier for startups and creative roles. Shorter if the job posting says they value clear communication. Or tell the agent what you want, like "make it more confident".' },
  { q: 'Can I use it to rewrite just one paragraph?', a: 'Yes. Paste the section you want to fix. Works for opening hooks, experience paragraphs, or closing statements.' },
  { q: 'Is it free?', a: 'Yes. Free without an account. Sign up for 5 free rewrites every day, no credit card needed.' },
]

export default function RewriteCoverLetter() {
  return (
    <ToolPageLayout
      seo={{
        title: 'Cover Letter Rewriter | Sound Confident, Not Generic | ToneSwap',
        description: 'Rewrite your cover letter to sound confident and natural. Paste your draft, pick a tone, and get a polished version that sounds like you wrote it. Free to try.',
        canonical: `${SITE_URL}/rewrite/cover-letter`,
      }}
      label="Cover letter rewriter"
      headline={<>A cover letter that{' '}sounds like you</>}
      subtitle="Paste your draft and get a confident, polished version. Not a template. Not generic AI. Your words, cleaned up and ready to submit."
      preset={{ intent: 'formal', recipient: 'recruiter' }}
      steps={[
        { title: 'Paste your draft', desc: 'Add your cover letter draft. Rough notes, bullet points, or a full draft all work.' },
        { title: 'Pick your tone', desc: 'Formal for corporate roles, Friendlier for startups and creative positions, or tell the agent what you want.' },
        { title: 'Polish and submit', desc: 'Get a confident, natural version. Tweak anything you want, then attach it to your application.' },
      ]}
      faqs={FAQS}
      relatedToolsCurrent="/rewrite/cover-letter"
    />
  )
}
