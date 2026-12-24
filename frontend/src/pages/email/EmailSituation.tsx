import { Link, useLocation } from 'react-router-dom'
import ToolPageLayout from '../../components/ToolPageLayout'
import GuideSection from '../../components/GuideSection'
import { SITUATION_PAGES, type SituationPage } from './situationContent'
import { SITE_URL } from '../../lib/site'

const linkClass = 'text-txt underline underline-offset-4'

function Guide({ page }: { page: SituationPage }) {
  const others = SITUATION_PAGES.filter(p => p.path !== page.path)
  return (
    <>
      <GuideSection title="Before and after" intro="Real kinds of drafts, rewritten with the advice below. The rewrites keep only what the draft says: no new facts, dates or promises.">
        {page.examples.map(e => (
          <div key={e.label} className="py-5 border-b border-bdr last:border-0">
            <h3 className="font-semibold text-base text-txt mb-3">{e.label}</h3>
            <p className="font-sans text-caption text-muted mb-1">Draft</p>
            <p className="font-sans text-small text-muted leading-[1.7] mb-3">{e.draft}</p>
            <p className="font-sans text-caption text-muted mb-1">Better</p>
            <p className="font-sans text-small text-txt leading-[1.7]">{e.better}</p>
          </div>
        ))}
      </GuideSection>

      <GuideSection title={page.principlesTitle} intro="Five rules that cover most cases.">
        {page.principles.map(p => (
          <div key={p.title} className="py-5 border-b border-bdr last:border-0">
            <h3 className="font-semibold text-base text-txt mb-1">{p.title}</h3>
            <p className="font-sans text-small text-muted leading-[1.7]">{p.body}</p>
          </div>
        ))}
      </GuideSection>

      <GuideSection title="Phrases to swap" intro="Small changes that make the same email clearer.">
        <dl>
          {page.swaps.map(s => (
            <div key={s.instead} className="py-4 border-b border-bdr last:border-0 grid grid-cols-1 sm:grid-cols-2 gap-1 sm:gap-6">
              <dt className="font-sans text-small text-muted leading-[1.7]">
                <span className="sr-only">Instead of: </span><del className="decoration-redline decoration-[1.5px]">{s.instead}</del>
              </dt>
              <dd className="font-sans text-small text-txt leading-[1.7]"><span className="sr-only">Try: </span>{s.try}</dd>
            </div>
          ))}
        </dl>
      </GuideSection>

      <GuideSection title="A template to start from" intro="Fill in the brackets, then paste it into the box at the top to make it sound like you.">
        <pre className="whitespace-pre-wrap font-sans text-small text-txt/80 leading-[1.8] bg-surface border border-bdr rounded-lg p-5">{page.template}</pre>
      </GuideSection>

      <GuideSection title="Before you send">
        <div className="space-y-4 font-sans text-small text-muted leading-[1.8]">
          <p>
            Not sure how your email will come across? Paste it into the{' '}
            <Link to="/email-tone-checker" className={linkClass}>email tone checker</Link>: it shows the tone, the words causing it, and what to change first.
          </p>
          <p>
            Other situations:{' '}
            {others.map((o, i) => (
              <span key={o.path}>
                <Link to={o.path} className={linkClass}>{o.label.toLowerCase()}</Link>
                {i < others.length - 1 ? ', ' : '.'}
              </span>
            ))}
            {' '}More reading:{' '}
            {page.reading.map((r, i) => (
              <span key={r.to}>
                <Link to={r.to} className={linkClass}>{r.label.toLowerCase()}</Link>
                {i < page.reading.length - 1 ? ' and ' : '.'}
              </span>
            ))}
          </p>
        </div>
      </GuideSection>
    </>
  )
}

export default function EmailSituation() {
  const { pathname } = useLocation()
  const page = SITUATION_PAGES.find(p => p.path === pathname.replace(/\/$/, '')) ?? SITUATION_PAGES[0]
  return (
    // Keyed by page: moving between two situation pages remounts the
    // workspace, so the new page's situation and example are the ones used.
    <ToolPageLayout
      key={page.path}
      seo={{ ...page.seo, canonical: `${SITE_URL}${page.path}` }}
      label={page.label}
      headline={page.headline}
      subtitle={page.subtitle}
      preset={{ intent: 'formal', situation: page.situation, example: page.exampleText, placeholder: page.placeholder }}
      steps={[
        { title: 'Paste your draft', desc: 'Your own words, however rough. Or try the example to see what changes.' },
        { title: 'The agent knows the situation', desc: `This page tells the agent what kind of email it is, so the rewrite fits. Keep Formal for most messages, or pick Friendlier for a colleague you write to every day.` },
        { title: 'Copy and send', desc: 'The rewrite uses only the facts in your draft. Read it once, then copy it into your email.' },
      ]}
      guide={<Guide page={page} />}
      faqs={page.faqs}
      relatedToolsCurrent={page.path}
    />
  )
}
