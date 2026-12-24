import ToolPageLayout from '../../components/ToolPageLayout'
import { SITE_URL } from '../../lib/site'

const FAQS = [
  { q: 'What kind of review content can I rewrite?', a: 'Self-assessments, peer feedback, manager evaluations, 360 reviews, goal reflections, and promotion cases. Works for any review format.' },
  { q: 'Will it make my feedback sound too soft?', a: 'That depends on the tone you pick. Formal keeps it professional but direct. Shorter strips filler without softening the message. You control how it reads, and you see every change.' },
  { q: 'Can I rewrite just one section?', a: 'Yes. Paste a single paragraph or bullet point. Works well for fixing your "areas for improvement" section or strengthening your accomplishments.' },
  { q: 'Is it free?', a: 'Yes. Free without an account. Sign up for 5 free rewrites every day, no credit card needed.' },
]

export default function RewritePerformanceReview() {
  return (
    <ToolPageLayout
      seo={{
        title: 'Performance Review Rewriter | Write Better Self-Reviews | ToneSwap',
        description: 'Rewrite your performance review, self-assessment, or peer feedback to sound clear and professional. Paste your draft, pick a tone, and get a polished version. Free to try.',
        canonical: `${SITE_URL}/rewrite/performance-review`,
      }}
      label="Review rewriter"
      headline={<>Performance reviews{' '}that actually say something</>}
      subtitle="Stop staring at a blank self-review. Paste your rough notes and get a version that highlights your impact clearly and professionally."
      preset={{ intent: 'formal' }}
      steps={[
        { title: 'Paste your feedback', desc: 'Drop in your self-review, peer feedback, or manager notes. Raw bullet points work fine.' },
        { title: 'Pick the tone', desc: 'Formal for formal reviews, Shorter to keep it direct, or tell the agent "highlight my impact".' },
        { title: 'Submit with confidence', desc: 'Get a polished version that reads well in your company review system.' },
      ]}
      faqs={FAQS}
      relatedToolsCurrent="/rewrite/performance-review"
    />
  )
}
