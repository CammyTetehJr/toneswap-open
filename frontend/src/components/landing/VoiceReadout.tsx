// An example voice profile, labelled as an example: the kind of readings
// ToneSwap keeps for each account (sentence length, formality, openings,
// sign-off, words to avoid). Matches the hero's sender, Sam.
const READINGS: { label: string; value: string; meter?: number }[] = [
  { label: 'Sentence length', value: '14 words on average', meter: 0.45 },
  { label: 'Formality', value: 'Relaxed, still professional', meter: 0.55 },
  { label: 'Openings', value: 'Gets to the point in the first line' },
  { label: 'Sign-off', value: 'Thanks, Sam' },
  { label: 'Never says', value: 'circle back, synergy, per my last email' },
]

export default function VoiceReadout() {
  return (
    <div className="rounded-lg border border-bdr-strong bg-surface">
      <div className="flex items-center justify-between border-b border-bdr px-5 py-3.5">
        <h3 className="text-small font-semibold text-txt">Voice profile</h3>
        <p className="text-caption text-muted">Example, from 6 emails</p>
      </div>
      <dl className="divide-y divide-bdr px-5">
        {READINGS.map(r => (
          <div key={r.label} className="grid grid-cols-[9rem_1fr] items-center gap-4 py-3.5">
            <dt className="text-small text-muted">{r.label}</dt>
            <dd className="text-small text-txt">
              {r.meter !== undefined ? (
                <span className="flex items-center gap-3">
                  <span aria-hidden className="h-1 w-24 flex-none overflow-hidden rounded-full bg-bdr">
                    <span className="block h-full rounded-full bg-txt" style={{ width: `${r.meter * 100}%` }} />
                  </span>
                  {r.value}
                </span>
              ) : r.value}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  )
}
