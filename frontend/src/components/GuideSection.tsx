import type { ReactNode } from 'react'

// A long-form section for ToolPageLayout's guide slot: title and optional
// intro on the left, content on the right.
export default function GuideSection({ title, intro, children }: { title: string; intro?: ReactNode; children: ReactNode }) {
  return (
    <section className="px-6 sm:px-8 py-12 sm:py-16 border-t border-bdr">
      <div className="max-w-5xl mx-auto">
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_2fr] gap-12 lg:gap-20">
          <div>
            <h2 className="font-semibold text-2xl text-txt mb-3">{title}</h2>
            {intro && <p className="font-sans text-caption text-muted leading-[1.8]">{intro}</p>}
          </div>
          <div>{children}</div>
        </div>
      </div>
    </section>
  )
}
