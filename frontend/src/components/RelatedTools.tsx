import { Link } from 'react-router-dom'

const ALL_TOOLS = [
  { href: '/email-tone-checker', label: 'Email Tone Checker', desc: 'See how your email will come across' },
  { href: '/tone-changer', label: 'Tone Changer', desc: 'Change the tone of any text instantly' },
  { href: '/essay-rewriter', label: 'Essay Rewriter', desc: 'Rewrite essay paragraphs in academic English' },
  { href: '/rewrite/email', label: 'Email Rewriter', desc: 'Fix the tone of any email draft' },
  { href: '/rewrite/cold-email', label: 'Cold Email Rewriter', desc: 'Write outreach that gets replies' },
  { href: '/rewrite/slack-message', label: 'Slack Rewriter', desc: 'Sound clear and confident on Slack' },
  { href: '/rewrite/cover-letter', label: 'Cover Letter Rewriter', desc: 'A cover letter that sounds like you' },
  { href: '/rewrite/performance-review', label: 'Review Rewriter', desc: 'Write better self-reviews' },
  { href: '/paraphrase-tool', label: 'Paraphrase Tool', desc: 'Rewrite any text online for free' },
  { href: '/professional-email-rewriter', label: 'Professional Email', desc: 'Polish any email into clean copy' },
  { href: '/rewrite-in-my-voice', label: 'Rewrite in My Voice', desc: 'AI that writes like you' },
  { href: '/blog/change-tone-guide', label: 'How to Change Tone', desc: 'The 4 dimensions of writing tone' },
  { href: '/blog/email-rewrite-checklist', label: 'Email Rewrite Checklist', desc: '5 steps to fix any email draft' },
  { href: '/blog/soften-blunt-message', label: 'Soften a Blunt Message', desc: 'Be direct without burning bridges' },
  { href: '/blog/confident-emails', label: 'Confident Email Phrases', desc: 'Stop undermining yourself in emails' },
  { href: '/blog/ai-writing-patterns', label: 'AI Writing Patterns', desc: '7 tells your readers can spot' },
]

interface Props {
  current: string
  max?: number
}

export default function RelatedTools({ current, max = 3 }: Props) {
  const tools = ALL_TOOLS.filter(t => t.href !== current).slice(0, max)

  return (
    <section className="px-6 sm:px-8 py-12 sm:py-16 border-t border-bdr">
      <div className="max-w-5xl mx-auto">
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_2fr] gap-12 lg:gap-20">
          <div>
            <h2 className="font-semibold text-2xl text-txt">Related tools</h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-px bg-bdr">
            {tools.map((tool) => (
              <Link key={tool.href} to={tool.href} className="bg-bg p-4 hover:bg-surface transition-colors block">
                <h3 className="font-semibold text-sm text-txt mb-1">{tool.label}</h3>
                <p className="font-sans text-caption text-muted leading-[1.7]">{tool.desc}</p>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
