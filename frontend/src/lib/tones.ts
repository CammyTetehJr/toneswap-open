/** Tones the UI sends: the workspace actions, then the essay rewriter's styles. */
export type Tone =
  | 'professional' | 'casual' | 'simple'
  | 'essay_paragraph' | 'research_paper' | 'discussion_post' | 'prof_email' | 'thesis_section'

export const TONE_LABELS: Record<Tone, string> = {
  professional: 'Formal',
  casual: 'Friendlier',
  simple: 'Shorter',
  essay_paragraph: 'Essay paragraph',
  research_paper: 'Research paper',
  discussion_post: 'Discussion post',
  prof_email: 'Email to professor',
  thesis_section: 'Thesis section',
}

/** Locked without Pro. The server enforces the same list (backend/app/services/tones.py). */
export const PRO_TONES: Tone[] = ['research_paper', 'discussion_post', 'prof_email', 'thesis_section']

export const PRO_TONE_LABELS = PRO_TONES.map(t => TONE_LABELS[t])

/** A label for any stored tone, including ones the UI no longer sends. */
export function toneLabel(tone: string): string {
  return TONE_LABELS[tone as Tone] ?? tone
}
