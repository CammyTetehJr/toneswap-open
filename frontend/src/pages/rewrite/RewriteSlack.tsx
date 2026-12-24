import ToolPageLayout from '../../components/ToolPageLayout'
import { SITE_URL } from '../../lib/site'

const FAQS = [
  { q: 'Why would I rewrite a Slack message?', a: 'Slack messages to your manager, a client channel, or a cross-team thread carry more weight than they seem. A quick rewrite can make you sound more confident, clear, or diplomatic without overthinking it.' },
  { q: 'What tone should I use for Slack?', a: 'Friendlier works for most channels. Use Formal for messages to leadership or clients. Shorter is good when you need to simplify a technical update for a non-technical audience.' },
  { q: 'Can it shorten my message?', a: 'Yes. Pick Shorter and it will cut filler words and tighten your message. Most Slack messages are too long anyway.' },
  { q: 'Is it free?', a: 'Yes. Free without an account. Sign up for 5 free rewrites every day, no credit card needed.' },
]

export default function RewriteSlack() {
  return (
    <ToolPageLayout
      seo={{
        title: 'Slack Message Rewriter: Sound Clear, Not Curt | ToneSwap',
        description: 'Fix a Slack message before you hit send. Paste it, pick a tone, and get a clearer, friendlier or more confident version in seconds. Free, no signup.',
        canonical: `${SITE_URL}/rewrite/slack-message`,
      }}
      label="Slack rewriter"
      headline={<>Rewrite your Slack messages{' '}before you hit send</>}
      subtitle="That message to your manager or a client channel matters more than you think. Get the tone right in seconds."
      preset={{ intent: 'friendlier', recipient: 'colleague' }}
      steps={[
        { title: 'Paste your message', desc: 'Drop in the Slack message you want to fix. Could be a reply, an update, or an ask.' },
        { title: 'Pick a tone', desc: 'Friendlier for casual channels, Formal for leadership updates, Shorter to cut jargon.' },
        { title: 'Send it', desc: 'Copy the result and paste it into Slack. Clear, concise, and sounds like you.' },
      ]}
      faqs={FAQS}
      relatedToolsCurrent="/rewrite/slack-message"
    />
  )
}
