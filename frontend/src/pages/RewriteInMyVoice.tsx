import { Link } from 'react-router-dom'
import ToolPageLayout from '../components/ToolPageLayout'
import { SITE_URL } from '../lib/site'

const FAQS = [
  { q: 'How many samples do I need?', a: 'Two samples to get started, ten or more for a strong match. The profile improves as you use it.' },
  { q: 'How is this different from ChatGPT?', a: 'ChatGPT gives the same output to everyone. ToneSwap builds a profile from your actual writing and applies it to every rewrite, so the result sounds like you wrote it, not like a language model.' },
  { q: 'Is my writing data private?', a: "Yes. Your samples are stored only on your account and are never used to train anyone else's profile." },
  { q: 'What kind of writing can I use as samples?', a: 'Anything you have written: emails, LinkedIn posts, Slack messages, reports, blog posts. The more varied the better.' },
]

export default function RewriteInMyVoice() {
  return (
    <ToolPageLayout
      seo={{
        title: 'Rewrite Text in Your Own Voice | AI That Learns How You Write | ToneSwap',
        description: 'ToneSwap learns your writing style from samples you provide, then rewrites any text to sound like you wrote it. The more you use it, the better it gets.',
        canonical: `${SITE_URL}/rewrite-in-my-voice`,
      }}
      label="Personal voice AI"
      headline={<>AI that rewrites text{' '}in your voice</>}
      subtitle="Most AI rewrites sound the same. ToneSwap learns how you write and uses that to make every rewrite sound like you wrote it, not like a language model."
      preset={{ intent: 'friendlier' }}
      heroExtra={
        <div className="flex flex-col sm:flex-row items-start gap-3">
          <Link to="/auth?mode=signup" className="btn-primary px-6 py-3">
            Build your voice profile free
          </Link>
          <Link to="/voice" className="btn-ghost px-6 py-3 text-sm">
            See how voice works
          </Link>
        </div>
      }
      editorExtra={
        <p className="font-sans text-caption text-muted mb-6">
          Try a rewrite below. Sign up to connect your voice profile and make every rewrite sound like you.
        </p>
      }
      stepsTitle="How voice learning works"
      steps={[
        { title: 'Add writing samples', desc: 'Paste a few emails, posts, or messages you have written. ToneSwap analyzes your style.' },
        { title: 'Rewrite any text', desc: 'Paste what you want to rewrite. ToneSwap uses your profile to match your tone and vocabulary.' },
        { title: 'It gets better over time', desc: 'Every rewrite you approve sharpens the profile. After a few sessions, the output sounds noticeably like you.' },
      ]}
      faqs={FAQS}
      relatedToolsCurrent="/rewrite-in-my-voice"
    />
  )
}
