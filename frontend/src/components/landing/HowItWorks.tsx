import { EXAMPLE_RUN } from '../agent/demoRun'

// The agent's loop, in order. Numbered because it is a real sequence. Each
// step shows what it actually returned on the hero's email.
const COPY: Record<string, { title: string; body: string }> = {
  read: { title: 'Reads the draft', body: "Who it's for, what you're asking, and how it comes across." },
  plan: { title: 'Makes a plan', body: 'What to change and what to keep, decided before it writes a word.' },
  write: { title: 'Rewrites in your voice', body: 'Your sentence length, your words, your sign-off.' },
  check: { title: 'Checks its work', body: 'Names, dates, numbers and questions from your draft, so nothing you meant gets lost.' },
}

export default function HowItWorks() {
  return (
    <ol className="grid gap-4 md:grid-cols-4">
      {EXAMPLE_RUN.steps.map((s, i) => (
        <li key={s.id} className="relative rounded-lg border border-bdr bg-surface p-5">
          <div className="flex items-center gap-3">
            <span className="flex h-7 w-7 items-center justify-center rounded-full border border-bdr-strong text-small font-semibold text-txt">{i + 1}</span>
            {i < EXAMPLE_RUN.steps.length - 1 && <span aria-hidden className="hidden md:block h-px flex-1 bg-gradient-to-r from-bdr-strong to-transparent" />}
          </div>
          <h3 className="mt-4 text-body font-semibold text-txt">{COPY[s.id].title}</h3>
          <p className="mt-1 text-small text-muted">{COPY[s.id].body}</p>
          <p className="mt-4 border-t border-bdr pt-3 text-caption text-txt/70">
            <span className="text-muted">On the example above: </span>{s.detail}
          </p>
        </li>
      ))}
    </ol>
  )
}
