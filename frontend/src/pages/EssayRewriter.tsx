import ToolPageLayout from '../components/ToolPageLayout'
import type { Preset } from '../components/workspace/Workspace'
import { SITE_URL } from '../lib/site'
import { FREE_WORD_LIMIT, PRO_WORD_LIMIT } from '../lib/plan'
import { PRO_TONES, TONE_LABELS, type Tone } from '../lib/tones'

// A deliberately clunky paragraph to show the academic rewrite on.
const DEMO_INPUT = 'It is important to note that effective communication plays a pivotal role in achieving desired results. By fostering a culture of collaboration and continuous improvement, stakeholders can unlock significant value and enhance overall organizational effectiveness. Furthermore, the adoption of data-driven methodologies enables teams to make informed decisions and allocate resources in a strategic and impactful manner.'

// Five academic styles as the workspace's actions.
const STEPS: [Tone, string][] = [
  ['essay_paragraph', 'Rewrite it as an essay paragraph'],
  ['research_paper', 'Rewrite it as research paper prose'],
  ['discussion_post', 'Rewrite it as a discussion post'],
  ['prof_email', 'Rewrite it as an email to your professor'],
  ['thesis_section', 'Rewrite it as a thesis section'],
]

const PRESET: Preset = {
  intent: 'essay_paragraph',
  actions: STEPS.map(([tone, step]) => ({ value: tone, label: TONE_LABELS[tone], tone, step, pro: PRO_TONES.includes(tone) })),
  example: DEMO_INPUT,
  placeholder: 'Paste a paragraph from your essay...',
}

const USE_CASES = [
  {
    before: 'Stilted draft',
    after: 'Academic prose',
    example:
      'Turn a paragraph that reads like a textbook summary into one that sounds like it was written for a research journal, without losing what you meant.',
  },
  {
    before: 'Too informal',
    after: 'Essay-ready',
    example:
      'Take a casually-worded section of your draft and rewrite it for a professor: formal vocabulary, longer sentences, the right register.',
  },
  {
    before: 'Awkward English',
    after: 'Natural flow',
    example:
      'For non-native English writers: paste a paragraph and get a version that flows naturally without changing what you wanted to say.',
  },
  {
    before: 'Wordy and repetitive',
    after: 'Tight and clear',
    example:
      'Cut redundant phrases, tighten loose sentences, and keep the argument intact. Helpful for hitting word count without losing substance.',
  },
]

const FAQS = [
  {
    q: 'What does the essay rewriter actually do?',
    a: 'Paste a paragraph from your essay, pick the academic tone, and ToneSwap rewrites it to sound more scholarly without changing your meaning. It adjusts vocabulary, sentence structure, and register so the paragraph reads like academic writing instead of a draft.',
  },
  {
    q: 'Is it free?',
    a: 'Yes. You can use it without an account. Sign up free for 5 academic rewrites every day, no card needed. Pro unlocks longer paragraphs and unlimited rewrites if you are working on a full paper.',
  },
  {
    q: 'Will it change what my paragraph means?',
    a: 'No. The argument stays the same. Only the wording, sentence structure, and register change. If a sentence has a specific claim or citation, it will be preserved.',
  },
  {
    q: 'Can I use this on a whole essay?',
    a: 'Right now you paste one paragraph at a time. This is intentional. Paragraph-by-paragraph rewriting gives you control over what gets rewritten and what stays. A bulk-essay mode is on the roadmap.',
  },
  {
    q: 'Is this OK to use for school?',
    a: 'You should always check your institution\'s rules on AI assistance. ToneSwap is designed as a writing-improvement tool: you bring the ideas, the research, and the original draft. The tool helps you express what you already wrote in clearer, more academic prose. Most universities allow this kind of editing assistance, but the rules vary.',
  },
  {
    q: 'Will Turnitin or AI detectors flag the rewrite?',
    a: 'ToneSwap rewrites based on the writing patterns of academic prose, which are more varied than typical AI output. Most users find rewrites read as human-written. That said, no rewrite tool can guarantee zero false positives from AI detectors. The safest approach is to use ToneSwap to learn academic patterns and then revise the result yourself in your own words.',
  },
  {
    q: 'I am a non-native English speaker. Will this help?',
    a: 'Yes. This is one of the most common use cases. Paste your paragraph in your own English, and ToneSwap rewrites it in natural academic English while keeping your argument and style. You can compare the original and rewrite side by side to see which patterns shifted.',
  },
  {
    q: 'What kinds of essays does it work for?',
    a: 'Any kind. Research papers, term papers, thesis sections, discussion board posts, literature reviews, lab report write-ups, application essays. The academic tone works across humanities and STEM fields.',
  },
]

export default function EssayRewriter() {
  return (
    <ToolPageLayout
      seo={{
        title: 'Essay Paragraph Rewriter | Rewrite in Academic English | ToneSwap',
        description:
          'Free essay rewriter for students. Paste a paragraph from your essay and rewrite it in actual academic English. Works for research papers, term papers, theses, and discussion board posts. No sign-up needed.',
        canonical: `${SITE_URL}/essay-rewriter`,
      }}
      label="For students"
      headline={
        <>
          Rewrite your essay paragraphs{' '}
          in actual academic English
        </>
      }
      subtitle="Paste a paragraph from your essay, pick the kind of academic register you need, and get a version that sounds like a real academic wrote it. Built for students writing research papers, theses, and term papers."
      preset={PRESET}
      steps={[
        {
          title: 'Paste a paragraph',
          desc: `One paragraph at a time. Up to ${PRO_WORD_LIMIT.toLocaleString('en-US')} words on Pro, ${FREE_WORD_LIMIT} words free. Most essay sections fit comfortably.`,
        },
        {
          title: 'Pick the academic register you need',
          desc: 'Five academic styles: Essay paragraph, Research paper, Discussion post, Email to professor, Thesis section. Each is tuned for a specific academic context, so pick the one that matches your assignment. Polish fixes errors and changes nothing else.',
        },
        {
          title: 'See every change, then copy',
          desc: 'The rewrite appears in your paragraph as tracked changes, with a check that your names, dates and numbers survived. Copy it, or edit the result first.',
        },
      ]}
      useCases={USE_CASES}
      useCasesTitle="When to use it"
      useCasesSubtitle="Real situations where students reach for the essay rewriter."
      faqs={FAQS}
      relatedToolsCurrent="/essay-rewriter"
    />
  )
}
