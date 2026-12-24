// The backend's situation keys (backend/app/services/ai.py SITUATIONS).
export type Situation = 'reply' | 'follow_up' | 'say_no' | 'apologize' | 'ask'

// One page per situation: a short guide, examples, and the workspace with
// that situation set. The "better" versions use only facts from their draft,
// the same rule the situation prompts follow.

export interface SituationPage {
  path: string
  situation: Situation
  /** Short name used in links between the pages. */
  name: string
  seo: { title: string; description: string }
  label: string
  headline: string
  subtitle: string
  exampleText: string
  placeholder: string
  examples: { label: string; draft: string; better: string }[]
  principlesTitle: string
  principles: { title: string; body: string }[]
  swaps: { instead: string; try: string }[]
  template: string
  faqs: { q: string; a: string }[]
  /** Guides on the blog worth reading next. */
  reading: { to: string; label: string }[]
}

const FREE = {
  q: 'Is it free?',
  a: 'Yes. You can rewrite without an account, or sign up for 5 free rewrites a day. Every new account also gets 14 days of Pro, with no card.',
}

export const SITUATION_PAGES: SituationPage[] = [
  {
    path: '/email/say-no',
    situation: 'say_no',
    name: 'Say no',
    seo: {
      title: 'How to Say No Politely in an Email: Examples + Free Tool',
      description: 'Decline a request, a meeting or extra work by email without guilt or a maybe. Examples, phrases that work, and a free tool that rewrites your no.',
    },
    label: 'Say no in an email',
    headline: 'Say no in an email, clearly and kindly',
    subtitle: 'Paste your draft. ToneSwap rewrites it so the no comes early, stays warm, and does not turn into a maybe.',
    exampleText: "Hi Priya, thanks so much for thinking of me for the onboarding committee, I really appreciate it!! I'm so sorry, I feel terrible, but I'm not sure I'll be able to take it on right now with the Q4 launch, maybe I could help a bit later? Sorry again, Alex",
    placeholder: 'Paste the email where you need to say no...',
    examples: [
      {
        label: 'Declining extra work from your manager',
        draft: "Hey Sam, I'd love to help with the vendor review but honestly I'm swamped with the migration and I don't know if I can do both properly, what do you think?",
        better: "Hi Sam, I can't take on the vendor review and still do the migration properly. If the review is the priority, which part of the migration should I pause?",
      },
      {
        label: 'Turning down a client request',
        draft: "Hi Lena, thanks for the idea about adding the export feature! Unfortunately I'm afraid that it might not really be possible to fit it into this phase of the project, sorry about that.",
        better: "Hi Lena, thanks for the export idea. It won't fit into this phase of the project, so we'll leave it out for now.",
      },
      {
        label: 'Declining a job offer',
        draft: "Dear Ms. Ortiz, Thank you so much for the offer, it truly means a lot. After a lot of thinking I have unfortunately decided that I will not be accepting the position. I'm really sorry for any inconvenience.",
        better: "Dear Ms. Ortiz, thank you for the offer, it means a lot. After careful thought, I've decided not to accept the position.",
      },
    ],
    principlesTitle: 'How to say no in an email',
    principles: [
      { title: 'Say no in the first two sentences', body: 'A paragraph of thanks before the answer makes the reader hope, then read it twice. Thank them, then give the answer.' },
      { title: 'Thank them once', body: 'One line of thanks shows you took the request seriously. Three lines of thanks and apologies read as guilt, and guilt sounds like you could be talked round.' },
      { title: 'Give a reason only if it is short and true', body: '"I\'m fully booked with the Q4 launch" is enough. You do not owe a full account, and a long reason invites the reader to solve it instead of accepting the answer.' },
      { title: 'Do not turn the no into a maybe', body: '"I\'m not sure I can" and "maybe later" tell the reader to ask again. If you mean no, write "I can\'t take this on."' },
      { title: 'Offer an alternative only if you mean it', body: 'Pointing to someone else, a later date or a smaller piece of the work is generous when it is real. When it is not, it just moves the no to a later, more awkward email.' },
    ],
    swaps: [
      { instead: "I'm not sure I'll be able to", try: "I can't" },
      { instead: "I'm so sorry, I feel terrible", try: 'Thanks for thinking of me' },
      { instead: 'Unfortunately, due to a number of competing priorities at this time', try: "I'm fully booked with the launch" },
      { instead: 'Maybe another time?', try: "I can't this quarter. Ask me again in January. (Only if you would say yes then.)" },
      { instead: 'Let me think about it (when you already know)', try: "I'll pass on this one" },
    ],
    template: "Hi [name],\n\nThanks for asking me to [the request]. I can't take it on [right now / this month] because [one short reason].\n\n[Optional, only if true: [Name] might be a good fit, or I could help with [a smaller piece] in [month].]\n\nBest,\n[you]",
    faqs: [
      { q: 'How do you politely say no in an email?', a: 'Thank them in one line, say no in the first two sentences, give a short reason if you have one, and close warmly. Skip long apologies: they make the no sound negotiable.' },
      { q: 'Should I give a reason when I decline?', a: 'Give one if it is short and true. A single line such as "I\'m at capacity until the launch" is enough. A long explanation invites the reader to solve your reason instead of accepting the answer.' },
      { q: 'How do I say no to my manager by email?', a: 'Say what you cannot do and ask them to choose. "I can\'t take on the review and finish the migration this week. Which should come first?" turns a refusal into a priority question your manager can answer.' },
      { q: 'Is it rude to say no without apologizing?', a: 'No. Thanking someone is polite; apologizing for a reasonable decision is not required. One sorry is fine if you mean it, but more than one makes you sound unsure.' },
      { q: 'What does the Say no setting do?', a: 'It rewrites your draft so the no comes early and stays a no, keeps it warm without over-apologizing, and keeps a reason or an alternative only if your draft already has one. It does not invent excuses.' },
      FREE,
    ],
    reading: [
      { to: '/blog/soften-blunt-message', label: 'How to soften a blunt message' },
      { to: '/blog/confident-emails', label: 'Confident email phrases' },
    ],
  },
  {
    path: '/email/follow-up',
    situation: 'follow_up',
    name: 'Follow up',
    seo: {
      title: 'Follow-Up Email After No Response: Examples + Free Tool',
      description: 'Write a follow-up email that gets a reply without sounding pushy. Examples for no response, after an interview and after a proposal, plus a free rewriter.',
    },
    label: 'Follow-up email',
    headline: 'Follow up without nagging',
    subtitle: 'Paste the follow-up you are about to send. ToneSwap puts the ask first, drops the guilt, and makes it easy to reply.',
    exampleText: "Hi Dana, just circling back on my last email, not sure if you saw it. I know you're super busy so no worries at all, but I was just wondering if there was any update on the proposal? Sorry to bother you again! Thanks, Sam",
    placeholder: 'Paste your follow-up email...',
    examples: [
      {
        label: 'No response to a request',
        draft: "Hi Marco, I'm just following up on my email from last week as I haven't heard back. Did you get a chance to look at the budget numbers? Sorry for the reminder.",
        better: 'Hi Marco, did you get a chance to look at the budget numbers I sent last week?',
      },
      {
        label: 'After a job interview',
        draft: "Hi Jordan, I hope you're well! I just wanted to reach out and check in to see if there were any updates regarding the Product Designer role I interviewed for on Tuesday. I'm still very interested. Thank you so much!",
        better: "Hi Jordan, is there any update on the Product Designer role I interviewed for on Tuesday? I'm still very interested. Thank you.",
      },
      {
        label: 'After sending a proposal',
        draft: "Hey Ana, just bumping this to the top of your inbox! Wondering if you had any thoughts on the proposal we sent over? We'd love to get started soon.",
        better: "Hi Ana, have you had a chance to review the proposal we sent? We'd like to get started soon.",
      },
    ],
    principlesTitle: 'How to write a follow-up email',
    principles: [
      { title: 'Lead with the ask, not the history', body: '"Any update on the proposal I sent on Monday?" works better than two lines about your previous email. The reader needs to know what you want, not that they missed something.' },
      { title: 'Assume good intent', body: 'People miss emails. "As per my last email" and "just circling back" read as blame, even when you do not mean them that way.' },
      { title: 'Make it easy to answer', body: 'A yes or no question, or a choice of two dates, gets a faster reply than "any thoughts?". The less the reader has to write, the sooner they reply.' },
      { title: 'Add something new if you can', body: 'A deadline, a shorter version of the ask, or a useful link. A follow-up that only repeats the first email is easy to ignore a second time.' },
      { title: 'Reply in the same thread', body: 'The reader sees the original under your note and does not have to search for it.' },
    ],
    swaps: [
      { instead: 'Just circling back', try: 'Any update on the proposal?' },
      { instead: 'As per my last email', try: 'Following up on the proposal I sent on Monday' },
      { instead: 'Sorry to bother you again', try: '(Cut it.)' },
      { instead: 'Any thoughts?', try: 'Does Thursday work, or should I wait until next week?' },
      { instead: "I know you're super busy, so no worries if not", try: 'Could you let me know by Friday? (If there is a real deadline.)' },
    ],
    template: 'Hi [name],\n\nAny update on [the thing] I sent on [date]?\n\n[One line of new context, or the deadline, if you have one.]\n\n[A question they can answer in one line.]\n\nThanks,\n[you]',
    faqs: [
      { q: 'How do you write a follow-up email after no response?', a: 'Reply in the same thread, put the ask in the first sentence, make it easy to answer with a yes, a no or a date, and leave out guilt phrases like "as per my last email".' },
      { q: 'How long should I wait before following up?', a: 'For a normal work request, two or three business days is reasonable. After a job interview, wait until the date they gave you, or about a week if they gave none. If something is urgent, say so with a date in the first email.' },
      { q: 'How many times should I follow up?', a: 'Two follow-ups, spaced out, is usually plenty. If there is still no reply, a short last note that closes the loop ("I\'ll assume this isn\'t a priority right now") is polite and often gets an answer.' },
      { q: 'How do I follow up without sounding pushy?', a: 'Be specific and brief. Pushy comes from pressure words like "ASAP" and "again", and from guilt. A clear question with a reason for the timing reads as organized, not pushy.' },
      { q: 'What does the Follow up setting do?', a: 'It rewrites your draft so the ask is in the first two sentences, removes guilt and passive-aggressive phrasing, and ends with a specific question, or the deadline from your draft if it has one. It does not invent dates or details.' },
      FREE,
    ],
    reading: [
      { to: '/blog/confident-emails', label: 'Confident email phrases' },
      { to: '/blog/email-rewrite-checklist', label: 'The email rewrite checklist' },
    ],
  },
  {
    path: '/email/apology',
    situation: 'apologize',
    name: 'Apologize',
    seo: {
      title: 'How to Apologize Professionally in an Email: Examples',
      description: 'Write an apology email that owns the mistake in one line and moves on. Examples for a missed deadline, a wrong attachment and a client error, plus a free tool.',
    },
    label: 'Apology email',
    headline: 'Apologize once, then fix it',
    subtitle: 'Paste your apology. ToneSwap owns the mistake in one sentence, cuts the grovelling and the excuses, and keeps your plan to fix it.',
    exampleText: "Hi Ms. Chen, I am so, so sorry about the invoice mix-up, I really apologize, it was totally my fault and I feel awful. There was a lot going on with the system change but that's no excuse. Sorry again for the trouble. The corrected invoice is attached. Best, Jamie",
    placeholder: 'Paste your apology email...',
    examples: [
      {
        label: 'A missed deadline',
        draft: "Hi Raj, I'm really sorry, I know I said I'd have the report to you by Monday and I didn't, I've just been completely overwhelmed. I'm so sorry. I will send it Wednesday.",
        better: "Hi Raj, I'm sorry I missed Monday's deadline for the report. I'll send it to you on Wednesday.",
      },
      {
        label: 'The wrong attachment',
        draft: "Hi all, apologies!! I accidentally attached the wrong file to my last email, sorry for the confusion and any inconvenience. Here's the correct version attached.",
        better: 'Hi all, I attached the wrong file to my last email. The correct version is attached to this one. Sorry for the confusion.',
      },
      {
        label: 'A mistake a client noticed',
        draft: "Hi Ms. Chen, I am so, so sorry about the invoice mix-up, I really apologize, it was totally my fault and I feel awful. Sorry again for the trouble. The corrected invoice is attached.",
        better: "Hi Ms. Chen, I'm sorry about the invoice mix-up. It was my mistake. The corrected invoice is attached.",
      },
    ],
    principlesTitle: 'How to apologize in an email',
    principles: [
      { title: 'Say sorry once, early, and specifically', body: '"I\'m sorry I sent the wrong invoice" names the mistake. "Sorry for any inconvenience" sounds like a form letter.' },
      { title: 'Own it without blaming', body: 'A short clause of context is fine. A paragraph about the system, the team or the week reads as an excuse, even when every word is true.' },
      { title: 'Say what happens next', body: 'The fix, the corrected file, or what you will do differently matters more to the reader than how bad you feel.' },
      { title: 'Do not grovel', body: 'Repeating "sorry" and "I feel terrible" moves the focus to your feelings and quietly asks the reader to comfort you.' },
      { title: 'Match the size of the mistake', body: 'A broken link needs one line. A missed client deadline needs an apology, a fix and a date.' },
    ],
    swaps: [
      { instead: 'Sorry for any inconvenience this may have caused', try: "I'm sorry I sent the wrong invoice" },
      { instead: "I feel terrible, I'm so so sorry", try: "I'm sorry (once is enough)" },
      { instead: 'Mistakes were made', try: 'I made a mistake' },
      { instead: 'The system was down, and the team was short-staffed, and...', try: 'One clause of context at most' },
      { instead: "It won't happen again", try: "From now on I'll check the numbers before sending. (Only if you will.)" },
    ],
    template: "Hi [name],\n\nI'm sorry I [the specific mistake].\n\n[The fix: what you have done or will do, and when.]\n\n[Optional: what you will do differently.]\n\n[you]",
    faqs: [
      { q: 'How do you apologize professionally in an email?', a: 'Name the mistake in one sentence, take responsibility without excuses, and say what you are doing to fix it. Keep it short: a long apology can end up being about you rather than the reader.' },
      { q: 'Should I say "sorry" or "I apologize"?', a: 'Both work. "I\'m sorry" sounds more personal and "I apologize" more formal. Pick one and use it once.' },
      { q: 'Is "sorry for any inconvenience" a good apology?', a: 'It is better than nothing, but it is vague. Naming the actual mistake, such as "I\'m sorry I sent the wrong invoice", sounds sincere and shows you understand what went wrong.' },
      { q: 'Should I explain why the mistake happened?', a: 'Only if it helps the reader, and in one clause at most. A full explanation reads as an excuse, even when it is true.' },
      { q: 'What does the Apologize setting do?', a: 'It rewrites your draft so the mistake is owned plainly in one sentence, removes repeated apologies and blame-shifting, and keeps what happens next only if your draft says it. It does not promise fixes you did not write.' },
      FREE,
    ],
    reading: [
      { to: '/blog/confident-emails', label: 'Confident email phrases' },
      { to: '/blog/soften-blunt-message', label: 'How to soften a blunt message' },
    ],
  },
  {
    path: '/email/ask-politely',
    situation: 'ask',
    name: 'Ask for something',
    seo: {
      title: 'How to Ask Politely in an Email: Examples + Free Tool',
      description: 'Ask for an update, a favor or a deadline by email without sounding demanding or unsure. Examples, phrases that work, and a free tool that rewrites your ask.',
    },
    label: 'Polite request email',
    headline: 'Ask for what you need, politely',
    subtitle: 'Paste your request. ToneSwap puts the ask up front, makes it specific, and keeps it easy to say yes, or no.',
    exampleText: "Hi Leo, I hope you're doing well and having a great week! I'm so sorry to bother you, I know you're incredibly busy, but I was just wondering if there's any chance you might possibly be able to take a look at the slides before the client meeting if you have time? No worries if not! Thanks so much, Mia",
    placeholder: 'Paste the email with your request...',
    examples: [
      {
        label: 'Asking for an update',
        draft: 'Hi Kim, sorry to bother you, I was wondering if there might be any update on the contract at all? No rush!',
        better: 'Hi Kim, is there any update on the contract? No rush.',
      },
      {
        label: 'Asking your manager for time',
        draft: "Hey Chris, I was hoping that maybe at some point we could find some time to sit down and possibly chat about my role and responsibilities going forward, if that's okay?",
        better: 'Hi Chris, could we set up time to talk about my role and responsibilities going forward?',
      },
      {
        label: 'Asking a team for something by a date',
        draft: 'Hi team, whenever you get a moment it would be great if you could maybe send over your hours for the month, I need them for payroll which closes on the 28th.',
        better: 'Hi team, please send me your hours for the month by the 28th, when payroll closes.',
      },
    ],
    principlesTitle: 'How to ask for something in an email',
    principles: [
      { title: 'Put the ask in the first or second sentence', body: 'A request after three lines of warm-up reads as nervous, and a busy reader may stop before they reach it.' },
      { title: 'Be specific: what, and by when', body: '"Could you review slides 4 to 7 by Thursday noon?" is easier to say yes to than "could you take a look sometime?".' },
      { title: 'Give only the context needed to say yes', body: 'Why you need it, in one line. The full backstory can go in an attachment or a call.' },
      { title: 'Make it easy to say no', body: '"If this week doesn\'t work, let me know and I\'ll ask someone else" makes a yes feel like a choice, not an obligation.' },
      { title: 'Drop the stacked hedges', body: '"Just", "possibly", "if you have time" and "no worries if not" in one sentence make the request sound optional, so it gets treated that way.' },
    ],
    swaps: [
      { instead: 'I was just wondering if you might possibly...', try: 'Could you...' },
      { instead: 'Sorry to bother you', try: '(Cut it, or end with "Thanks in advance".)' },
      { instead: 'When you get a chance', try: 'By Thursday' },
      { instead: 'Any thoughts?', try: 'Do you approve, or should I change the budget first?' },
      { instead: "I know you're incredibly busy", try: '(Cut it.)' },
    ],
    template: "Hi [name],\n\nCould you [the specific ask] by [date]?\n\n[One line on why it matters.]\n\n[Optional: If that doesn't work, let me know and I'll [alternative].]\n\nThanks,\n[you]",
    faqs: [
      { q: 'How do you politely ask for something in an email?', a: 'Put the request near the top, phrase it as a question ("Could you..."), make it specific with what you need and by when, and add one line on why. Thank them once at the end.' },
      { q: 'How do I ask for an update without being rude?', a: 'Ask directly and name the thing: "Is there an update on the contract?" That is polite. What reads as rude is pressure, such as "ASAP" or "still waiting", not directness.' },
      { q: 'Is "I was wondering if" polite?', a: 'It is polite but weak. It hides the request and makes it easy to ignore. "Could you" is just as polite and much clearer.' },
      { q: 'How do I ask my manager for something?', a: 'Name the ask, give the reason in one line, and suggest a time or option so they only need to confirm. "Could we meet for 20 minutes this week to talk about my role? Thursday afternoon works for me."' },
      { q: 'What does the Ask setting do?', a: 'It rewrites your draft so the request comes in the first or second sentence, keeps only the context needed, makes it specific using the details in your draft, and leaves room to say no. It does not add deadlines you did not write.' },
      FREE,
    ],
    reading: [
      { to: '/blog/confident-emails', label: 'Confident email phrases' },
      { to: '/blog/email-rewrite-checklist', label: 'The email rewrite checklist' },
    ],
  },
  {
    path: '/email/reply',
    situation: 'reply',
    name: 'Reply',
    seo: {
      title: 'How to Reply to an Email Professionally: Examples',
      description: 'Reply to any work email clearly: answer their point first, keep it short and end with a next step. Examples, phrases to drop, and a free reply rewriter.',
    },
    label: 'Reply to an email',
    headline: 'Reply to any email, clearly and professionally',
    subtitle: 'Paste your draft reply. ToneSwap answers their point in the first sentence, drops the filler, and ends with a clear next step.',
    exampleText: "Hi Carla, I hope this email finds you well! Thank you so much for reaching out and for your email. Regarding your question, I've looked into it and I think Thursday should work fine for the review on our end, but let me double-check with the team first. Let me know if you have any other questions! Best, Ben",
    placeholder: 'Paste your draft reply...',
    examples: [
      {
        label: 'Confirming a time',
        draft: "Hi Carla, I hope this email finds you well! Thank you so much for reaching out. Regarding your question, I think Thursday should work fine for the review on our end, but let me double-check with the team first.",
        better: "Hi Carla, Thursday should work for the review. I'll double-check with the team and confirm.",
      },
      {
        label: 'Answering a client question',
        draft: 'Dear Mr. Okafor, Thank you for your email and for your patience. In response to your inquiry regarding the delivery date, I wanted to let you know that the shipment is expected to arrive next Tuesday. Please do not hesitate to contact us should you have any further questions.',
        better: 'Dear Mr. Okafor, your shipment is expected to arrive next Tuesday. Thank you for your patience.',
      },
      {
        label: 'Replying when you need more time',
        draft: "Hi Nina, thanks for sending this over! I haven't had a chance to go through it properly yet as things have been hectic, but I'll try to get back to you on it sometime soon hopefully.",
        better: "Hi Nina, thanks for sending this. I haven't reviewed it yet, and I'll get back to you soon.",
      },
    ],
    principlesTitle: 'How to reply to an email professionally',
    principles: [
      { title: 'Answer first', body: 'They wrote with a question, so the first sentence should answer it. Pleasantries can come after, or not at all.' },
      { title: 'Answer everything they asked', body: 'If their email had three questions, reply to all three, in the same order. Numbered answers help when there are several.' },
      { title: 'Skip the filler opener', body: '"I hope this email finds you well" and "Thank you for your email" push the answer down without adding anything.' },
      { title: 'End with a next step', body: 'Who does what, and by when. "I\'ll confirm by Wednesday" closes the loop; "let me know if you have questions" does not.' },
      { title: 'Match their tone and length', body: 'A two-line question deserves a short reply. A formal message from a client deserves a formal one.' },
    ],
    swaps: [
      { instead: 'I hope this email finds you well', try: '(Cut it.)' },
      { instead: 'Thank you for your email', try: 'Go straight to the answer' },
      { instead: 'Regarding your question, ...', try: 'Yes, Thursday works.' },
      { instead: 'Let me know if you have any questions', try: "I'll confirm with the team by Wednesday." },
      { instead: 'Please find attached', try: "I've attached" },
    ],
    template: 'Hi [name],\n\n[The direct answer to their question.]\n\n[Any detail they need to act on it.]\n\n[The next step: who does what, by when.]\n\n[you]',
    faqs: [
      { q: 'How do you reply to an email professionally?', a: 'Answer their main question in the first sentence, address every point they raised, keep it as short as their email or shorter, and end with a clear next step.' },
      { q: 'How do I start a reply email?', a: 'With the answer, or with their name and then the answer: "Hi Carla, yes, Thursday works." A short thanks is fine when they did something for you. "I hope this email finds you well" is not needed.' },
      { q: 'How quickly should I reply to a work email?', a: 'Within one business day is a common expectation. If you need longer, a short reply saying when you will answer properly is better than silence.' },
      { q: 'How do I end a reply?', a: 'With the next step: what you will do, or what you need from them, and by when. "Best" or "Thanks" is a fine sign-off.' },
      { q: 'What does the Reply setting do?', a: 'It rewrites your draft so their point is answered in the first sentence, keeps only what your draft actually answers, removes filler openers, and ends with a next step if your draft implies one.' },
      FREE,
    ],
    reading: [
      { to: '/blog/email-rewrite-checklist', label: 'The email rewrite checklist' },
      { to: '/blog/change-tone-guide', label: 'How to change the tone of your writing' },
    ],
  },
]
