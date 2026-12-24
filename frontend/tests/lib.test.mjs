import { describe, test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { load } from './helpers.mjs'

const lib = await load(`
  export { checkSummary } from './src/lib/agentCheck'
  export { EXAMPLE_RUN } from './src/components/agent/demoRun'
  export { liveRedlineParts, redlineParts } from './src/lib/textDiff'
  export { paraphraseApi } from './src/lib/api'
  export { messageLabel, messageTitle, parseUtc, APP_PATHS } from './src/lib/appShell'
`)
const { checkSummary, EXAMPLE_RUN, liveRedlineParts, redlineParts, paraphraseApi } = lib
const { messageLabel, messageTitle, parseUtc, APP_PATHS } = lib

const summary = (kept, missing = [], question = null) =>
  checkSummary({ kept, missing, question }).text

test('checkSummary lists what the rewrite kept', () => {
  assert.equal(checkSummary(null), null)
  assert.equal(summary(['Dana', 'Sam', 'Tuesday']), 'Kept Dana, Sam and Tuesday.')
  assert.equal(summary(['Dana'], [], 'kept'), 'Kept your question and Dana.')
  assert.equal(summary(['A', 'B', 'C', 'D', 'E'], [], 'kept'),
    'Kept your question, A, B, C and 2 more.')
  assert.equal(summary([]), 'No names, dates or numbers to keep.')
})

test('checkSummary warns about what the rewrite dropped', () => {
  const miss = checkSummary({ kept: ['Dana'], missing: ['$1,200', 'March'], question: 'dropped' })
  assert.equal(miss.warn, true)
  assert.equal(miss.text, 'Not in the rewrite: $1,200 and March. Your question is no longer'
    + ' a question. Add back anything that matters before you send.')
})

test('the homepage example run shows the real steps and check', () => {
  const step = (id) => EXAMPLE_RUN.steps.find((s) => s.id === id).detail
  assert.deepEqual(EXAMPLE_RUN.steps.map((s) => s.id), ['read', 'plan', 'write', 'check'])
  assert.equal(step('check'), checkSummary(EXAMPLE_RUN.check).text)
  assert.equal(step('read'), EXAMPLE_RUN.read)
  assert.equal(step('plan'), EXAMPLE_RUN.plan)
  assert.doesNotMatch(JSON.stringify(EXAMPLE_RUN), /[–—]/)
})

const DRAFT = 'Hi Dana,\n\nSorry to bother you again, but is there any update on the role?'
  + '\n\nThanks so much,\nSam'
const FULL = 'Hi Dana,\n\nIs there an update on the role?\n\nThanks so much,\nSam'
const deleted = (parts) => parts.filter((p) => typeof p === 'object' && 'del' in p)
  .map((p) => p.del).join('')
const shown = (parts) => parts.map((p) => (typeof p === 'string' ? p : p.ins ?? '')).join('')

test('live tracked changes do not strike the part of the draft not yet reached', () => {
  const early = liveRedlineParts(DRAFT, '\nHi Dana,\n\nIs there')
  assert.ok(!deleted(early).includes('Thanks'))
  assert.ok(!deleted(early).includes('Sam'))
  assert.ok(shown(early).startsWith('Hi Dana'))
  assert.ok(shown(early).includes('Is there'))

  const mid = liveRedlineParts(DRAFT, 'Hi Dana,\n\nIs there an update on the role?')
  assert.ok(deleted(mid).includes('Sorry'))
  assert.ok(!deleted(mid).includes('Thanks'))
})

test('finished live tracked changes equal the final ones', () => {
  assert.deepEqual(liveRedlineParts(DRAFT, FULL), redlineParts(DRAFT, FULL))
})

function ndjson(lines, { status = 200, chunk = 5 } = {}) {
  if (status !== 200) return new Response(JSON.stringify(lines[0]), { status })
  const bytes = new TextEncoder().encode(lines.map((l) => JSON.stringify(l) + '\n').join(''))
  const body = new ReadableStream({
    start(c) {
      for (let i = 0; i < bytes.length; i += chunk) c.enqueue(bytes.slice(i, i + chunk))
      c.close()
    },
  })
  return new Response(body, { status, headers: { 'content-type': 'application/x-ndjson' } })
}

async function streamError(response) {
  globalThis.fetch = async () => response
  return paraphraseApi.stream({ text: DRAFT, tone: 'casual' }, () => {}).then(
    () => assert.fail('did not throw'),
    (e) => e,
  )
}

describe('paraphraseApi.stream', () => {
  const dispatched = []
  const realFetch = globalThis.fetch
  before(() => {
    globalThis.localStorage = { getItem: () => null }
    globalThis.window = { dispatchEvent: (e) => dispatched.push(e.type) }
  })
  after(() => {
    delete globalThis.localStorage
    delete globalThis.window
    globalThis.fetch = realFetch
  })

  test('reads ndjson split anywhere and resolves with done', async () => {
    let sent
    const done = { type: 'done', result: FULL, daily_remaining: 2, read: 'Reads fine.' }
    globalThis.fetch = async (url, init) => {
      sent = { url, body: JSON.parse(init.body) }
      return ndjson([
        { type: 'read', text: 'Polite, but the ask is buried.' },
        { type: 'plan', text: 'Lead with the ask.' },
        { type: 'delta', text: '\nHi Dana,\n\n' },
        { type: 'delta', text: 'Is there an update on the role?\n\nThanks so much,\nSam' },
        done,
      ])
    }
    const events = []
    const res = await paraphraseApi.stream(
      { text: DRAFT, tone: 'casual', mode: 'rewrite', instruction: '  keep it warm ' },
      (e) => events.push(e),
    )
    assert.equal(sent.url, '/api/paraphrase/stream')
    assert.equal(sent.body.instruction, 'keep it warm')
    assert.equal(sent.body.tone, 'casual')
    assert.ok(!('mode' in sent.body))
    assert.deepEqual(events.map((e) => e.type), ['read', 'plan', 'delta', 'delta'])
    const deltas = events.filter((e) => e.type === 'delta').map((e) => e.text).join('')
    assert.equal(deltas.trim(), FULL)
    assert.equal(res.result, FULL)
    assert.equal(res.read, 'Reads fine.')
    assert.ok(!('type' in res))
    assert.ok(dispatched.includes('ts:data-changed'))
  })

  test('throws on an error line', async () => {
    const message = 'That took too long. Try again in a moment. This one did not count.'
    const err = await streamError(ndjson([
      { type: 'delta', text: 'Hi' },
      { type: 'error', status: 504, message },
    ]))
    assert.equal(err.status, 504)
    assert.equal(err.message, message)
  })

  test('throws when the stream ends without done', async () => {
    const err = await streamError(ndjson([{ type: 'delta', text: 'Hi' }]))
    assert.equal(err.status, 502)
  })

  test('throws limits with their code', async () => {
    const detail = { code: 'guest_limit', message: 'You have used your 3 free rewrites for today.' }
    const err = await streamError(ndjson([{ detail }], { status: 429 }))
    assert.equal(err.status, 429)
    assert.equal(err.code, 'guest_limit')
  })
})

test('messageLabel uses the first line that is not a greeting', () => {
  const text = 'Hi Dana,\n\nCould you sign off the budget by Friday?\n\nThanks,\nSam'
  assert.equal(messageLabel(text), 'Could you sign off the budget by Friday?')
  assert.equal(messageLabel(''), 'Untitled message')
  const long = messageLabel('x'.repeat(80))
  assert.ok(long.length <= 47)
  assert.ok(long.endsWith('…'))
})

test('messageTitle names the reader from the greeting', () => {
  assert.equal(messageTitle('Hi Dana,\n\nAny update?'), 'Message to Dana')
  assert.equal(messageTitle('hey Priya, can we move it'), 'Message to Priya')
  assert.equal(messageTitle('Hi there, quick one'), 'New message')
  assert.equal(messageTitle('Can we move the call?'), 'New message')
})

test('parseUtc reads zone-less API times as UTC', () => {
  const minuteAgo = Date.now() - 60_000
  const iso = new Date(minuteAgo).toISOString().replace('Z', '')
  assert.ok(Math.abs(parseUtc(iso) - minuteAgo) < 2000)
  assert.equal(parseUtc('2026-12-10T10:00:00Z'), Date.UTC(2026, 11, 10, 10))
})

test('the app shell covers the signed-in pages', () => {
  assert.deepEqual(APP_PATHS, ['/dashboard', '/history', '/voice', '/settings'])
})
