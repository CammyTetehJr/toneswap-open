import ToolPageLayout from '../components/ToolPageLayout'
import { SITE_URL } from '../lib/site'

const FAQS = [
  { q: 'Is this paraphrase tool free?', a: 'Yes. Free to use without an account. Sign up for 5 free paraphrases every day, no credit card needed.' },
  { q: 'Will it change what my text means?', a: 'No. The meaning stays the same. Only the wording and tone change.' },
  { q: 'What makes this different from other paraphrasers?', a: 'Most tools reword your text and stop. ToneSwap reads it first, makes a plan, shows every change it made and checks that your names, dates and numbers survived. It also learns your personal writing style over time.' },
  { q: 'What types of text can I paraphrase?', a: 'Any text. Emails, academic writing, blog posts, social media copy, reports, cover letters. Paste it in and pick a tone.' },
]

export default function ParaphraseTool() {
  return (
    <ToolPageLayout
      seo={{
        title: 'Free Paraphrase Tool | Rewrite Any Text Online | ToneSwap',
        description: `Free online paraphrase tool. Paste any text and rewrite it in seconds. Make it friendlier, more formal or shorter, or say what you want in your own words. No sign-up needed.`,
        canonical: `${SITE_URL}/paraphrase-tool`,
      }}
      label="Free to use"
      headline={<>Free online{' '}paraphrase tool</>}
      subtitle={`Paste any text and get a rewritten version in your chosen tone. No sign-up, no install. Pick a tone and copy your result in seconds.`}
      preset={{ intent: 'formal' }}
      steps={[
        { title: 'Paste your text', desc: 'Add any text you want to rephrase. Emails, essays, reports, anything works.' },
        { title: 'Choose a tone', desc: 'Polish, Friendlier, Formal or Shorter, or tell the agent what you want in your own words.' },
        { title: 'Copy your rewrite', desc: 'Get a fresh version with the same meaning and a different style. Ready in seconds.' },
      ]}
      faqs={FAQS}
      relatedToolsCurrent="/paraphrase-tool"
    />
  )
}
