import { describe, test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { noDist, serveDist, launch, openPage, json } from './helpers.mjs'

const DAY = 864e5
const user = {
  id: 7,
  email: 'dana@example.com',
  voice_onboarding_completed: true,
  subscription_status: null,
  subscription_period_end: null,
  is_pro: true,
  on_trial: true,
  trial_ends_at: new Date(Date.now() + 9 * DAY).toISOString(),
  voice_learning_enabled: true,
}
const history = [0, 1, 2, 3].map((i) => ({
  id: 50 - i,
  original_text: `Draft number ${i}`,
  rewritten_text: 'Rewritten',
  tone: 'professional',
  word_count: 3,
  saved_as_style: false,
  share_token: null,
  voice_score: 80 - i,
  created_at: new Date(Date.now() - i * DAY).toISOString(),
}))
const profiles = [
  { id: 1, name: 'Work', is_active: true, sample_count: 4 },
  { id: 2, name: 'Personal', is_active: false, sample_count: 1 },
]
// [delay ms, body]; history answers last, the order that exposed the bug.
const balance = { daily_remaining: 27, daily_limit: 30, is_pro: true }
const API = {
  '/api/auth/me': [60, user],
  '/api/credits/balance': [40, balance],
  '/api/history': [350, history],
  '/api/voice/profile': [200, { sample_count: 4, profile: null, samples: [], profiles }],
  '/api/voice/share/status': [100, null],
  '/api/stats': [80, { users: 400 }],
}

const SKELETON = '[skeleton] '
const isSkeleton = (s) => s.startsWith(SKELETON)
const navOnly = (s) => !isSkeleton(s)
  && !/Your draft|My Voice|History|Settings|Pro is free/.test(s)

describe('reloading as a returning user', { skip: noDist }, () => {
  let server, browser

  before(async () => {
    server = await serveDist((req, res, path) => {
      const [ms, body] = API[path] ?? [50, {}]
      setTimeout(() => json(res, 200, body), ms)
    })
    browser = await launch()
  })
  after(async () => {
    await browser?.close()
    await server?.close()
  })

  // The distinct text states of #root during one throttled reload.
  async function reloadStates(route, final, { clearSnapshots = false } = {}) {
    const page = await openPage(browser, server.origin)
    await page.evaluateOnNewDocument((skeleton) => {
      localStorage.setItem('ts_token', 'test-token')
      window.__states = []
      let last = null
      const tick = () => {
        const root = document.getElementById('root')
        const busy = document.querySelector('#root [aria-busy="true"]') ? skeleton : ''
        const text = root ? busy + root.innerText.replace(/\s+/g, ' ').trim() : ''
        if (text !== last) window.__states.push(last = text)
        requestAnimationFrame(tick)
      }
      requestAnimationFrame(tick)
    }, SKELETON)
    await page.goto(server.origin + route, { waitUntil: 'networkidle0' })
    if (clearSnapshots) {
      await page.evaluate(() => {
        for (const k of Object.keys(localStorage)) {
          if (k.startsWith('ts_snap_')) localStorage.removeItem(k)
        }
      })
    }
    const cdp = await page.createCDPSession()
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })
    await page.reload({ waitUntil: 'networkidle0' })
    await page.waitForFunction((re) => new RegExp(re).test(window.__states.at(-1)),
      { timeout: 10000 }, final.source)
    const states = await page.evaluate(() => window.__states)
    await page.close()
    return states.filter(Boolean)
  }

  const assertOneDashboard = (states) => {
    assert.ok(!states.some((s) => s.includes("Let's hear how you write")), 'first-visit header')
    assert.ok(!states.some(navOnly), 'empty page under the navbar')
    assert.equal(states.filter((s) => !isSkeleton(s)).length, 1, states.join('\n'))
  }

  const WORKSPACE = /27 rewrites left today.*Your draft/

  test('the dashboard repaints from its snapshot without a skeleton', async () => {
    const states = await reloadStates('/dashboard', WORKSPACE)
    assertOneDashboard(states)
    assert.ok(!states.some(isSkeleton))
  })

  test('the dashboard without a snapshot goes from skeleton to one screen', async () => {
    assertOneDashboard(await reloadStates('/dashboard', WORKSPACE, { clearSnapshots: true }))
  })

  test('pricing keeps its prerender and never shows the signed-out version', async () => {
    const states = await reloadStates('/pricing', /Your trial has 9 days left/)
    assert.ok(!states.some(navOnly))
    assert.ok(!states.some((s) => s.includes('Sign up')))
  })

  test('the tone changer never shows a Pro user the signed-out version', async () => {
    const states = await reloadStates('/tone-changer', /Your draft.*Polish Friendlier Formal/)
    assert.ok(!states.some((s) => s.includes('Sign up')))
  })

  const PAGES = { '/voice': /My Voice.*Voice profiles/, '/history': /Your last 100 rewrites/ }
  for (const [route, final] of Object.entries(PAGES)) {
    test(`${route} repaints from its snapshot in one screen`, async () => {
      const states = await reloadStates(route, final)
      assert.ok(!states.some((s) => s.includes('Loading...')))
      assert.ok(!states.some(isSkeleton))
      assert.equal(states.length, 1, states.join('\n'))
    })
  }
})
