import type { DraftCheck } from '../../lib/api'

// The example run the homepage workspace plays. It must match what the real
// agent produces for this draft: `check` is what backend draft_check.py returns
// for this draft and result. HowItWorks quotes the same steps.

export interface AgentStep {
  id: 'read' | 'plan' | 'write' | 'check'
  /** What the step found or did on this draft. */
  detail: string
}

export interface ExampleRun {
  draft: string
  read: string
  plan: string
  result: string
  check: DraftCheck
  tips: string[]
  steps: AgentStep[]
}

const draft =
  "Hi Dana,\n\nI'm so sorry to bother you again, but I just wanted to check in and see if there were any updates on the product designer role. I totally understand if you are busy! I interviewed last Tuesday and I'm still really excited about it. Thanks so much in advance!!\n\nSam"

const read = 'Friendly, but two apologies come before the point, so it reads unsure.'
const plan = 'Lead with the role, keep your enthusiasm, cut the apologies.'

export const EXAMPLE_RUN: ExampleRun = {
  draft,
  read,
  plan,
  result:
    "Hi Dana,\n\nI'm following up on the product designer role I interviewed for last Tuesday. I'm still really excited about it. Is there anything else you need from me?\n\nThanks,\nSam",
  check: { kept: ['Dana', 'Sam', 'Tuesday'], missing: [], question: null },
  tips: ['Opens with the role and the interview date.', 'Both apologies are gone.', 'Ends with a question Dana can answer.'],
  steps: [
    { id: 'read', detail: read },
    { id: 'plan', detail: plan },
    { id: 'write', detail: 'Cut it from 52 words to 31 and kept your enthusiasm.' },
    { id: 'check', detail: 'Kept Dana, Sam and Tuesday.' },
  ],
}
