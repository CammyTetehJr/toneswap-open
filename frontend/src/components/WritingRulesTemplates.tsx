import { useState } from 'react'
import { motion, AnimatePresence, MotionConfig } from 'framer-motion'
import { reducedMotion } from '../lib/motion'
import { CaretDown } from '@phosphor-icons/react'

const TEMPLATES = [
  {
    id: 'fiction-anti-ai',
    name: 'Fiction: Anti-AI Tells',
    audience: 'Fiction writers',
    preview: 'Eliminates proxy nouns, surveillance language, paired adjectives, emotional telling...',
    rules: `PROXY NOUNS
Never use "something" or "someone" as placeholders. Name the object. Describe the person.
Why: These words are shortcuts that avoid committing to a specific image. "Something moved in the dark" gives the reader nothing to see. "The curtain shifted" is a picture. The reader's imagination needs concrete material to work with. Vague placeholders starve it.
Never use "somehow" -- explain how, or cut the word entirely.
Never use "somewhere" -- name the place or give a spatial reference.

SURVEILLANCE LANGUAGE
Avoid "he files it away," "she registers it," "he clocks it," and equivalent constructions. Prefer "notice" or render the observation directly through behavior.
Why: These are words borrowed from technical and data-processing registers. They describe a character receiving information the way a system receives input. "He registers the tension in her shoulders" sounds precise, but it is distancing. The character is not observing; they are being demonstrated to observe. "He notices" works because it is neutral enough to carry whatever the moment needs. Or better: render it directly. "She hesitates before answering. He looks away and gives her the privacy."

PAIRED ADJECTIVES
No "low and deliberate," "soft and warm," "quiet and steady."
Why: AI models reach for paired adjectives because two words feel more descriptive than one. But they cancel each other out. "Low and deliberate" tells you less than "deliberate" alone, because "low" adds nothing the reader did not already infer. Use one specific word, or replace the pair with a concrete image.

CATEGORIZING PHRASES
Never write "the way it always did" or "the way she always did" -- cut entirely, it adds nothing.
Never write "couldn't help but [verb]" -- just use the verb. "She couldn't help but smile" means "she smiled." The "couldn't help but" is the author performing the character's lack of control instead of showing it.
Never write "found herself [verb]ing" -- just use the verb. Same problem. "She found herself staring" is a character watching herself from outside. "She stared" is a character in a moment.
Never write "there was something about [noun]" -- describe what specifically. This phrase is a placeholder for an observation the writer has not yet made.
Never write "the kind of [noun] that" -- describe it directly instead of categorizing it.
Why: All of these are categorizing constructions. They describe what something is like rather than what it is. They create distance between the reader and the scene. Direct rendering is always more alive.

EMOTIONAL TELLING
Show emotions through action and body language, not labels.
- No "a sense of [emotion]" or "a feeling of [emotion]"
- No "a wave of [emotion] washed over"
- No "felt [emotion] rising"
Why: Naming an emotion tells the reader what to feel instead of letting them feel it. "A wave of dread washed over her" is the author announcing the mood. "Her hand tightened on the doorframe" lets the reader discover the dread themselves. The reader's inference is always stronger than the author's instruction.

THE "SMALL" TIC
No "a small smile," "a small sound," "a small voice," "a small nod."
Why: AI overuses "small" as a modifier to make gestures feel subtle. But it flattens everything to the same register. A "small smile" is nothing. A "half-smile that did not reach her eyes" is a person. Use a specific descriptor or cut the adjective entirely.

OBSERVATION INTO ACTION
If a character notices something, show what they do with it, or do not do with it. Observation that becomes behavior or becomes silence is always more alive than observation that gets filed.

Commit to specifics. Every vague word is a missed opportunity for a concrete image that the reader can see.`,
  },
  {
    id: 'professional-email',
    name: 'Professional Email',
    audience: 'Business professionals',
    preview: 'Direct, clear, no filler words or hedge phrases...',
    rules: `Start with the point. No warm-up paragraph. No "I hope this finds you well."
End with a clear next step and a deadline. "Let me know your thoughts" is not a next step.
Remove all hedge words: "just," "maybe," "perhaps," "sort of," "kind of," "I think," "I was wondering if."
Use active voice. "The report was reviewed by the team" becomes "The team reviewed the report."
One topic per email. If you need to cover two things, send two emails.
Keep paragraphs to 2-3 sentences maximum.
Use bullet points for lists of 3 or more items.
No exclamation marks in professional context.
Write "you" more than "I." Focus on the reader, not yourself.
Subject line should be specific enough to act on: "Q3 timeline: confirm by Friday" not "Quick question."`,
  },
  {
    id: 'newsletter',
    name: 'Newsletter: Conversational',
    audience: 'Newsletter writers',
    preview: 'Engaging, personal, punchy openings, natural rhythm...',
    rules: `Open with a hook that earns the next sentence. No generic intros.
Write like you're explaining something to a smart friend over coffee.
Use contractions. "It is" sounds robotic. "It's" sounds human.
One idea per paragraph. Short paragraphs. Lots of white space.
Use specific examples instead of abstract claims. "Revenue grew 40%" beats "significant growth."
Break up long sections with subheadings that are interesting enough to scan.
End sections with a transition that pulls the reader forward.
No "In this article, we will discuss..." -- just discuss it.
Vary sentence length dramatically. Short. Then a longer one that builds on the thought and adds nuance. Then short again.
Write your first draft fast, then cut 30% of the words.`,
  },
  {
    id: 'cold-outreach',
    name: 'Cold Email: Direct',
    audience: 'Sales, founders',
    preview: 'Short, specific, focused on the reader, no fluff...',
    rules: `Keep the entire email under 100 words. Shorter is always better for cold outreach.
First sentence must reference something specific about the recipient. No generic openers.
No "I hope this finds you well." No "I wanted to reach out." No "My name is..."
State the value proposition in one sentence. What do they get?
One clear call to action. Not two. Not three. One.
Never use "synergy," "leverage," "partnership opportunity," "touch base," or "circle back."
End with a specific ask: "Do you have 15 minutes Thursday?" not "Let me know if you're interested."
No attachments in a cold email. No links in the first email if possible.
Write the subject line last. It should be specific and under 6 words.
Sound like a person, not a sales template.`,
  },
  {
    id: 'academic',
    name: 'Academic: Clear & Rigorous',
    audience: 'Researchers, students',
    preview: 'Precise, evidence-based, no filler, proper hedging...',
    rules: `Use precise language. "Many studies" is vague. "Fourteen peer-reviewed studies between 2019 and 2024" is specific.
Hedge only when genuinely uncertain. "This suggests" is appropriate for correlational data. "This proves" is not.
Define technical terms on first use. Do not assume the reader shares your exact subfield.
One claim per sentence. Complex claims need complex evidence, not complex grammar.
Active voice for methods ("We collected," "We analyzed"). Passive only when the agent is irrelevant.
No "it is interesting to note that" -- if it is interesting, the reader will notice.
Cite specific findings, not entire papers. "Smith (2023) found that X increased by 40%" not "Smith (2023) studied X."
Transitions should carry logical weight. "However" signals contradiction. "Furthermore" signals addition. Do not use them interchangeably.
Avoid nominalization. "We analyzed" not "We performed an analysis of."
Conclusion must state what the reader should do differently based on your findings.`,
  },
  {
    id: 'blog-seo',
    name: 'Blog Post: SEO-Friendly',
    audience: 'Content marketers',
    preview: 'Scannable, structured, keyword-aware, value-first...',
    rules: `Lead with the answer. If someone searched for this topic, give them what they need in the first paragraph.
Use H2 subheadings every 200-300 words. Make them specific: "How to fix X" not "About X."
Write at an 8th-grade reading level. Short words. Short sentences. Simple structure.
Include the target keyword naturally in the first 100 words, one H2, and the conclusion.
Every paragraph should pass the "so what?" test. If the reader can say "so what?" after reading it, cut it.
Use numbered lists for processes. Bullet points for features or options.
Link to other relevant content where it genuinely helps the reader.
No fluff paragraphs. No "In today's fast-paced world." No "As we all know."
End with a specific action the reader can take right now, not a vague inspirational closer.
Meta description should be under 155 characters and include the primary keyword.`,
  },
  {
    id: 'technical-docs',
    name: 'Technical Documentation',
    audience: 'Developers, technical writers',
    preview: 'Precise, task-oriented, scannable, no ambiguity...',
    rules: `Start every section with what the reader will accomplish, not background theory.
Use imperative mood for instructions: "Run the command" not "You should run the command."
One step per numbered item. Never combine two actions in one step.
Code examples must be complete and runnable. No pseudo-code unless explicitly labeled.
Define all parameters, flags, and options. Do not assume the reader will guess defaults.
Use consistent terminology. If you call it "token" once, do not call it "key" later.
Error messages should explain what went wrong AND how to fix it.
Keep sentences under 25 words. Technical content is hard enough without complex grammar.
Use tables for comparisons. Use code blocks for commands. Use callouts for warnings.
Version numbers and system requirements must be specific and current.`,
  },
  {
    id: 'personal-essay',
    name: 'Personal Essay: Honest Voice',
    audience: 'Memoir, personal writing',
    preview: 'Grounded in specifics, emotionally honest, no performative vulnerability...',
    rules: `Ground every reflection in a specific moment. "I learned a lot that year" is nothing. "I sat in the parking lot for twenty minutes before walking in" is a scene.
No performative vulnerability. Do not announce your emotions before showing them. "I'm going to be really honest here" means you weren't being honest before.
Use the senses. What did you see, hear, smell? Concrete details make memories real. Abstract reflections make them forgettable.
Avoid life-lesson endings. Do not wrap up with "And that's when I realized..." Let the reader draw their own conclusion from the story you told.
Write in your actual speaking rhythm. Read it out loud. If you wouldn't say it that way, rewrite it.
No "journey" or "chapter of my life" or "at the end of the day." These phrases flatten genuine experience into cliche.
Be specific about people. "My friend" is forgettable. "Marco, who always ordered two coffees because he said the first one was just practice" is a person.
Short paragraphs. Personal writing needs breathing room. Dense blocks of text feel like a lecture, not a conversation.
Do not explain what the story means. Trust the reader. If the details are specific enough, the meaning comes through.
Contractions always. "I am" and "it is" sound like a formal report, not a person reflecting.`,
  },
  {
    id: 'casual-social',
    name: 'Casual: Social & Messaging',
    audience: 'Social media, Slack, texts',
    preview: 'Relaxed, punchy, natural rhythm, no corporate speak...',
    rules: `Write the way you'd text a friend who's smart but busy. No filler. Get to the point.
Use contractions everywhere. "Do not" sounds like a legal document. "Don't" sounds like a person.
No corporate words: "leverage," "optimize," "synergy," "deliverables," "circle back," "bandwidth," "deep dive."
Sentence fragments are fine. Good, even. They add punch.
Start sentences with "And" or "But" when it feels natural. Grammar rules that kill rhythm aren't worth following.
One idea per message. If you're writing more than 3 lines in Slack, you're writing too much.
Humor is fine when it's natural. Forced humor is worse than no humor.
No emoji as punctuation unless that's genuinely how you write. Don't add them to seem casual.
Lowercase is fine for informal contexts. "hey, quick question" reads more naturally than "Hey, Quick Question."
Read it back in your head. If it sounds like a corporate memo pretending to be casual, start over.`,
  },
]

interface Props {
  onSelect: (rules: string) => void
}

export default function WritingRulesTemplates({ onSelect }: Props) {
  const [open, setOpen] = useState(false)
  const [expandedId, setExpandedId] = useState<string | null>(null)

  return (
    <MotionConfig reducedMotion={reducedMotion}>
      <div>
        <button
          onClick={() => setOpen(o => !o)}
          className="flex items-center gap-2 font-sans text-caption text-txt hover:text-txt/80 transition-colors"
        >
          Browse templates
          <CaretDown size={12} weight="thin" className={`transition-transform ${open ? 'rotate-180' : ''}`} />
        </button>

        <AnimatePresence>
          {open && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.2, ease: 'easeInOut' }}
              className="overflow-hidden"
            >
              <div className="mt-3 border-t border-bdr">
                {TEMPLATES.map((t) => (
                  <div key={t.id} className="border-b border-bdr">
                    <button
                      onClick={() => setExpandedId(expandedId === t.id ? null : t.id)}
                      className="w-full flex items-center justify-between gap-4 py-4 text-left group"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-3">
                          <span className="font-sans text-small text-txt/80 group-hover:text-txt transition-colors">{t.name}</span>
                          <span className="font-sans text-caption text-txt flex-shrink-0">{t.audience}</span>
                        </div>
                        {expandedId !== t.id && (
                          <p className="font-sans text-caption text-muted/60 mt-1 truncate">{t.preview}</p>
                        )}
                      </div>
                      <motion.span
                        animate={{ rotate: expandedId === t.id ? 45 : 0 }}
                        transition={{ duration: 0.2 }}
                        className="flex-shrink-0 font-sans text-muted text-lg leading-none"
                      >+</motion.span>
                    </button>

                    <AnimatePresence>
                      {expandedId === t.id && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: 'auto', opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.2, ease: 'easeInOut' }}
                          className="overflow-hidden"
                        >
                          <div className="pb-4">
                            <pre className="font-sans text-caption text-muted leading-[1.7] whitespace-pre-wrap bg-white dark:bg-bg border border-bdr p-4 max-h-48 overflow-y-auto mb-3">{t.rules}</pre>
                            <button
                              onClick={() => {
                                onSelect(t.rules)
                                setOpen(false)
                                setExpandedId(null)
                              }}
                              className="bg-txt text-bg font-sans text-caption px-4 py-2 rounded-sm hover:bg-txt/90 transition-colors"
                            >
                              Use this template
                            </button>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </MotionConfig>
  )
}
