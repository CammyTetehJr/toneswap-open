import { describe, test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import {
  noDist, serveDist, launch, openPage, json, readBody, clickButton, waitForButton,
} from './helpers.mjs'

const TRIAL_USER = {
  id: 900,
  email: 'new@example.com',
  voice_onboarding_completed: false,
  subscription_status: null,
  subscription_period_end: null,
  is_pro: true,
  on_trial: true,
  trial_ends_at: new Date(Date.now() + 14 * 864e5).toISOString(),
  voice_learning_enabled: true,
}

describe('Pricing to Stripe checkout', { skip: noDist }, () => {
  let server, browser
  let signedIn = false
  const subscribes = []

  before(async () => {
    server = await serveDist(async (req, res, path) => {
      if (path === '/__stripe') {
        res.writeHead(200, { 'content-type': 'text/html' })
        return res.end('<title>checkout</title>stripe')
      }
      const body = await readBody(req)
      if (path === '/api/auth/me') {
        return signedIn ? json(res, 200, TRIAL_USER) : json(res, 401, { detail: 'Signed out' })
      }
      if (path === '/api/auth/signup') {
        signedIn = true
        return json(res, 200, { token: 'tok', user: TRIAL_USER, is_new: true })
      }
      if (path === '/api/credits/subscribe') {
        subscribes.push(body.plan)
        return json(res, 200, { checkout_url: `${server.origin}/__stripe?plan=${body.plan}` })
      }
      json(res, 200, {})
    })
    browser = await launch()
  })
  after(async () => {
    await browser?.close()
    await server?.close()
  })

  // Opens /pricing in a fresh profile, with captures kept in localStorage so
  // they survive the jump to checkout.
  async function openPricing(token) {
    const context = await browser.createBrowserContext()
    const page = await openPage(context, server.origin)
    await page.evaluateOnNewDocument((t) => {
      if (location.pathname === '/__stripe') return
      if (t) localStorage.setItem('ts_token', t)
      const capture = (event, props) => {
        const all = JSON.parse(localStorage.getItem('__captured') || '[]')
        localStorage.setItem('__captured', JSON.stringify([...all, { event, props }]))
      }
      window.posthog = { identify() {}, reset() {}, capture }
    }, token)
    await page.goto(server.origin + '/pricing', { waitUntil: 'networkidle0' })
    return { context, page }
  }

  async function signUpFromPricing(page, plan) {
    assert.ok(await clickButton(page, 'Subscribe now instead', 'button, a'))
    await page.waitForFunction(() => location.pathname === '/auth', { timeout: 5000 })
    const params = new URL(page.url()).searchParams
    assert.equal(params.get('next'), 'checkout')
    assert.equal(params.get('plan'), plan)
    await page.type('input[type="email"]', 'new@example.com')
    await page.type('input[autocomplete="new-password"]', 'longenough1')
    await page.evaluate(() => document.querySelector('form').requestSubmit())
  }

  async function assertCheckout(page, plan, start) {
    await page.waitForFunction(() => location.pathname === '/__stripe', { timeout: 8000 })
    assert.deepEqual(subscribes.slice(start), [plan])
    const captured = await page.evaluate(() => JSON.parse(localStorage.getItem('__captured')))
    assert.ok(captured.some((c) => c.event === 'checkout_started' && c.props?.plan === plan),
      JSON.stringify(captured.map((c) => c.event)))
  }

  test('signed out: sign up, then checkout for the yearly default', async () => {
    signedIn = false
    const start = subscribes.length
    const { context, page } = await openPricing(null)
    try {
      await signUpFromPricing(page, 'annual')
      await assertCheckout(page, 'annual', start)
    } finally {
      await context.close()
    }
  })

  test('signed out: pick Monthly, sign up, then checkout for monthly', async () => {
    signedIn = false
    const start = subscribes.length
    const { context, page } = await openPricing(null)
    try {
      assert.ok(await clickButton(page, 'Monthly', 'button, a'))
      await signUpFromPricing(page, 'monthly')
      await assertCheckout(page, 'monthly', start)
    } finally {
      await context.close()
    }
  })

  test('on the trial: Subscribe goes straight to checkout', async () => {
    signedIn = true
    const start = subscribes.length
    const { context, page } = await openPricing('tok')
    try {
      await waitForButton(page, 'Subscribe for')
      assert.ok(await clickButton(page, 'Subscribe for', 'button, a'))
      await assertCheckout(page, 'annual', start)
    } finally {
      await context.close()
    }
  })
})
