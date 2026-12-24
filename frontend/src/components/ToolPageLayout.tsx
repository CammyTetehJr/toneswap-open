import { useState, type ReactNode } from 'react'
import { Helmet } from 'react-helmet-async'
import EmbeddedWorkspace from './workspace/EmbeddedWorkspace'
import type { Preset } from './workspace/Workspace'
import RelatedTools from './RelatedTools'
import Footer from './Footer'
import FaqSchema from './FaqSchema'

interface Step {
  title: string
  desc: string
}

interface UseCase {
  before: string
  after: string
  example: string
}

interface FAQ {
  q: string
  a: string
}

interface ToolPageLayoutProps {
  seo: { title: string; description: string; canonical: string }
  label: string
  headline: ReactNode
  subtitle: string
  /** How this page sets up the workspace; or pass `customEditor` instead. */
  preset?: Preset
  customEditor?: ReactNode
  heroExtra?: ReactNode
  editorExtra?: ReactNode
  steps: Step[]
  stepsTitle?: string
  useCases?: UseCase[]
  useCasesTitle?: string
  useCasesSubtitle?: string
  faqs: FAQ[]
  relatedToolsCurrent: string
  /** Long-form sections after the use cases. */
  guide?: ReactNode
}

export default function ToolPageLayout({
  seo,
  label,
  headline,
  subtitle,
  preset,
  customEditor,
  heroExtra,
  editorExtra,
  steps,
  stepsTitle = 'How it works',
  useCases,
  useCasesTitle = 'When to use this',
  useCasesSubtitle,
  faqs,
  relatedToolsCurrent,
  guide,
}: ToolPageLayoutProps) {
  const [openFaq, setOpenFaq] = useState<number | null>(null)

  return (
    <div className="min-h-screen">
      <Helmet>
        <title>{seo.title}</title>
        <meta name="description" content={seo.description} />
        <link rel="canonical" href={seo.canonical} />
      </Helmet>

      {/* Hero */}
      <section className="pt-24 sm:pt-28 pb-6 px-6 sm:px-8">
        <div className="max-w-5xl mx-auto">
          <div>
            <p className="font-sans text-caption text-muted mb-4">{label}</p>
            <h1 className="font-semibold text-4xl sm:text-5xl lg:text-6xl text-txt mb-4 leading-[1.05]">
              {headline}
            </h1>
            <p className="font-sans text-small text-muted max-w-[600px] leading-[1.8] mb-8">
              {subtitle}
            </p>
            {heroExtra}
          </div>
        </div>
      </section>

      {/* Editor */}
      <section className="px-6 sm:px-8 pb-12 sm:pb-16">
        <div className="max-w-5xl mx-auto">
          {editorExtra}
          <div>
            {customEditor ?? <EmbeddedWorkspace surface="tool" preset={preset} />}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="px-6 sm:px-8 py-12 sm:py-16 border-t border-bdr">
        <div className="max-w-5xl mx-auto">
          <div className="grid grid-cols-1 lg:grid-cols-[1fr_2fr] gap-12 lg:gap-20">
            <div>
              <h2 className="font-semibold text-2xl text-txt mb-3">{stepsTitle}</h2>
            </div>
            <div className="space-y-0">
              {steps.map((step, i) => (
                <div
                  key={i}
                  className="flex gap-5 py-5 border-b border-bdr last:border-0"
                >
                  <span className="font-sans text-sm text-txt flex-shrink-0 w-6">{String(i + 1).padStart(2, '0')}</span>
                  <div>
                    <h3 className="font-semibold text-base text-txt mb-1">{step.title}</h3>
                    <p className="font-sans text-caption text-muted leading-[1.8]">{step.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Use cases (optional) */}
      {useCases && useCases.length > 0 && (
        <section className="px-6 sm:px-8 py-12 sm:py-16 border-t border-bdr">
          <div className="max-w-5xl mx-auto">
            <div className="grid grid-cols-1 lg:grid-cols-[1fr_2fr] gap-12 lg:gap-20">
              <div>
                <h2 className="font-semibold text-2xl text-txt mb-3">{useCasesTitle}</h2>
                {useCasesSubtitle && (
                  <p className="font-sans text-caption text-muted leading-[1.8]">{useCasesSubtitle}</p>
                )}
              </div>
              <div className="space-y-0">
                {useCases.map((uc, i) => (
                  <div
                    key={i}
                    className="py-5 border-b border-bdr last:border-0"
                  >
                    <div className="flex items-center gap-2 mb-2 font-sans text-caption">
                      <del className="text-muted line-through decoration-redline decoration-[1.5px]">{uc.before}</del>
                      <ins className="no-underline font-medium text-txt">{uc.after}</ins>
                    </div>
                    <p className="font-sans text-small text-muted leading-[1.7]">{uc.example}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      )}

      {guide}

      <RelatedTools current={relatedToolsCurrent} />

      {/* FAQ */}
      <section className="px-6 sm:px-8 py-12 sm:py-16 border-t border-bdr">
        <div className="max-w-3xl mx-auto">
          <div className="grid grid-cols-1 lg:grid-cols-[1fr_2fr] gap-12 lg:gap-20">
            <div>
              <h2 className="font-semibold text-2xl text-txt">Questions</h2>
            </div>
            <div>
              <FaqSchema faqs={faqs} />
              {faqs.map((faq, i) => (
                <div key={i} className="border-b border-bdr last:border-0">
                  <button
                    onClick={() => setOpenFaq(openFaq === i ? null : i)}
                    className="w-full flex items-center justify-between gap-6 py-5 text-left group"
                  >
                    <span className="font-sans text-small text-txt/80 group-hover:text-txt transition-colors duration-150">{faq.q}</span>
                    <span aria-hidden className={`flex-shrink-0 text-muted text-title leading-none transition-transform duration-200 ${openFaq === i ? "rotate-45" : ""}`}>
                      +
                    </span>
                  </button>
                  <>
                    <div hidden={openFaq !== i} style={{ height: 'auto', opacity: 1 }} className="overflow-hidden">
                      <p className="pb-5 font-sans text-caption text-muted leading-[1.8] pr-8">{faq.a}</p>
                    </div>
                  </>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  )
}
