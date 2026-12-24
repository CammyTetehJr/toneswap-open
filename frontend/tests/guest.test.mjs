import { describe, test, before, after, beforeEach, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import {
  noDist, serveDist, launch, openPage, json, readBody,
  clickButton, hydrated, waitForButton, waitForText,
} from './helpers.mjs'

const DRAFT = 'can we move the call to friday afternoon instead, thanks'
const RESULT = 'Could we move the call to Friday afternoon? Thanks for your flexibility.'
// The server refuses these to guests before it streams.
const PRO_TONES = ['research_paper', 'discussion_post', 'prof_email', 'thesis_section']

async function api(req, res, path, streamed) {
  if (path === '/api/auth/me') return json(res, 401, {})
  if (path === '/api/credits/balance') {
    return json(res, 200, { daily_remaining: 3, daily_limit: 3 })
  }
  if (path !== '/api/paraphrase/stream') return json(res, 200, {})
  const body = await readBody(req)
  streamed.push(body)
  if (PRO_TONES.includes(body.tone)) {
    const detail = { code: 'pro_tone', message: 'Research paper is a Pro style.' }
    return json(res, 403, { detail })
  }
  res.writeHead(200, { 'content-type': 'application/x-ndjson' })
  const send = (event) => res.write(JSON.stringify(event) + '\n')
  send({ type: 'read', text: 'Casual, the ask is clear.' })
  send({ type: 'plan', text: 'Keep the ask, make it polite.' })
  RESULT.split(' ').forEach((w, i) => send({ type: 'delta', text: (i ? ' ' : '') + w }))
  send({
    type: 'done',
    result: RESULT,
    tips: [],
    daily_remaining: 2,
    check: { kept: ['Friday'], missing: [], question: 'kept' },
  })
  res.end()
}

describe('a guest on the public tool pages', { skip: noDist }, () => {
  const streamed = []
  const lastRun = () => streamed.at(-1)
  let server, browser, context, page

  const captured = (event) => page.evaluate(
    (e) => window.__captured.filter((c) => c.event === e).map((c) => c.props), event)
  const open = async (path) => {
    await page.goto(server.origin + path)
    await hydrated(page)
  }
  const runDraft = async () => {
    await open('/tone-changer')
    await page.type('textarea[aria-label="Your draft"]', DRAFT)
    await page.keyboard.down('Control')
    await page.keyboard.press('Enter')
    await page.keyboard.up('Control')
    await waitForText(page, /Done in/)
  }
  const runExample = async () => {
    assert.ok(await clickButton(page, 'Try an example'))
    assert.ok(await clickButton(page, 'Run'))
    await waitForText(page, /Done in/)
  }
  const selectAndCopy = (selector) => page.evaluate((s) => {
    const range = document.createRange()
    range.selectNodeContents(document.querySelector(s))
    getSelection().removeAllRanges()
    getSelection().addRange(range)
    document.execCommand('copy')
  }, selector)

  before(async () => {
    server = await serveDist((req, res, path) => api(req, res, path, streamed))
    browser = await launch()
  })
  beforeEach(async () => {
    streamed.length = 0
    context = await browser.createBrowserContext()
    page = await openPage(context, server.origin)
    await page.evaluateOnNewDocument(() => {
      window.__captured = []
      window.posthog = { capture: (event, props) => window.__captured.push({ event, props }) }
      try { navigator.clipboard.writeText = async () => {} } catch { /* read-only */ }
    })
  })
  afterEach(() => context?.close())
  after(async () => {
    await browser?.close()
    await server?.close()
  })

  test('a run on the tone changer streams the draft, then one signup card', async () => {
    await runDraft()
    assert.deepEqual(streamed.map((b) => b.text), [DRAFT])
    const runs = await captured('rewrite_completed')
    assert.equal(runs.length, 1)
    assert.equal(runs[0].surface, 'tool')
    assert.equal(runs[0].on_example, false)
    const nudges = await captured('signup_nudge_shown')
    assert.deepEqual(nudges.map((n) => n.surface), ['post_rewrite'])
    await waitForText(page, /2 free rewrites left today/)
  })

  const copied = { surface: 'editor', via: 'button', signed_in: false, place: 'tool' }

  test('the Copy button sends result_copied on desktop and on a phone', async () => {
    await runDraft()
    assert.ok(await clickButton(page, 'Copy'))
    assert.deepEqual(await captured('result_copied'), [copied])
    await page.setViewport({ width: 390, height: 844 })
    await waitForButton(page, 'Copy')
    assert.ok(await clickButton(page, 'Copy'))
    assert.deepEqual(await captured('result_copied'), [copied, copied])
  })

  test('select-copying the result counts once per result', async () => {
    await runDraft()
    await selectAndCopy('[data-result]')
    await selectAndCopy('[data-result]')
    assert.deepEqual(await captured('result_copied'), [{ ...copied, via: 'select' }])
  })

  test('copying the agent column is not a copy of the result', async () => {
    await runDraft()
    await selectAndCopy('aside[aria-label="Agent"]')
    assert.deepEqual(await captured('result_copied'), [])
  })

  test('a situation page runs its example with its situation', async () => {
    await open('/email/follow-up')
    await runExample()
    assert.equal(streamed.length, 1)
    assert.equal(lastRun().situation, 'follow_up')
    assert.equal(lastRun().tone, 'professional')
    assert.match(lastRun().text, /^Hi Dana, just circling back/)
    const runs = await captured('rewrite_completed')
    assert.equal(runs.length, 1)
    assert.equal(runs[0].on_example, true)
  })

  test('the essay page offers its academic styles and runs Essay paragraph', async () => {
    await open('/essay-rewriter')
    const chips = await page.evaluate(() =>
      [...document.querySelectorAll('[aria-label="What should the agent do?"] button')]
        .map((b) => ({ label: b.textContent.trim(), on: b.getAttribute('aria-pressed') })))
    assert.deepEqual(chips.map((c) => c.label), ['Polish', 'Essay paragraph',
      'Research paperPro', 'Discussion postPro', 'Email to professorPro', 'Thesis sectionPro'])
    assert.equal(chips.find((c) => c.on === 'true')?.label, 'Essay paragraph')
    await runExample()
    assert.equal(lastRun().tone, 'essay_paragraph')
  })

  test('a Pro style gets the trial pitch, reported as pro_feature', async () => {
    await open('/essay-rewriter')
    assert.ok(await clickButton(page, 'Research paper'))
    assert.ok(await clickButton(page, 'Try an example'))
    assert.ok(await clickButton(page, 'Run'))
    await waitForText(page, /Try every style free/)
    assert.equal(lastRun().tone, 'research_paper')
    const shown = await captured('upgrade_prompt_shown')
    assert.ok(shown.some((p) => p.trigger === 'pro_feature'), JSON.stringify(shown))
  })
})
