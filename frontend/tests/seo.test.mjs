import { describe, test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import {
  FRONTEND, DIST, noDist, serveDist, launch, openPage, hydrated,
} from './helpers.mjs'

const source = (f) => readFileSync(join(FRONTEND, f), 'utf8')
const ROUTES = [...source('prerender.mjs').match(/const ROUTES = \[([\s\S]*?)\]/)[1]
  .matchAll(/'([^']+)'/g)].map((m) => m[1])
const SITUATIONS = {
  '/email/say-no': 'Paste the email where you need to say no...',
  '/email/follow-up': 'Paste your follow-up email...',
  '/email/apology': 'Paste your apology email...',
  '/email/ask-politely': 'Paste the email with your request...',
  '/email/reply': 'Paste your draft reply...',
}
const SITUATION_PAGES = Object.keys(SITUATIONS)
const WITH_FAQ = ['/', '/pricing', '/tone-changer', '/rewrite/cold-email',
  '/blog/change-tone-guide', ...SITUATION_PAGES]
const DEPTH = {
  '/tone-changer': {
    words: 1000,
    links: ['/blog/change-tone-guide', '/rewrite-in-my-voice', '/email-tone-checker'],
  },
  '/email-tone-checker': {
    words: 700,
    links: ['/tone-changer', '/blog/confident-emails', '/blog/soften-blunt-message'],
  },
  ...Object.fromEntries(SITUATION_PAGES.map((r) => [r, {
    words: 900,
    links: ['/email-tone-checker', ...SITUATION_PAGES.filter((o) => o !== r)],
  }])),
}

const html = (r) => readFileSync(join(DIST, r === '/' ? 'index.html' : `${r.slice(1)}/index.html`),
  'utf8')
const attr = (page, re) => page.match(re)?.[1]
const count = (page, re) => page.match(re)?.length ?? 0
const visibleText = (page) => page
  .replace(/<script[\s\S]*?<\/script>/g, ' ')
  .replace(/<[^>]+>/g, ' ')
  .replace(/&#x27;|&#39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&')
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>')
  .replace(/\s+/g, ' ')
const LD_JSON = /<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g
const squash = (t) => t.replace(/\s+/g, ' ').trim()

describe('prerendered pages', { skip: noDist }, () => {
  const SITE = noDist ? '' : attr(html('/'), /<link rel="canonical" href="([^"]+)"/)
  const urlFor = (r) => (r === '/' ? SITE : SITE + r)

  test('every public page is prerendered', () => {
    for (const r of ROUTES) assert.ok(existsSync(join(DIST, r.slice(1), 'index.html')), r)
  })

  test('each page has one of each head tag, pointing at itself', () => {
    assert.match(SITE, /^https?:\/\/[^/]+$/)
    const tags = {
      canonical: /<link rel="canonical"/g,
      description: /<meta name="description"/g,
      robots: /<meta name="robots"/g,
      'og:url': /<meta property="og:url"/g,
      'og:title': /<meta property="og:title"/g,
      'og:description': /<meta property="og:description"/g,
      'twitter:title': /<meta name="twitter:title"/g,
      title: /<title[ >]/g,
    }
    for (const r of ROUTES) {
      const page = html(r)
      for (const [name, re] of Object.entries(tags)) {
        assert.equal(count(page, re), 1, `${r} ${name}`)
      }
      assert.equal(attr(page, /<link rel="canonical" href="([^"]+)"/), urlFor(r), r)
      assert.equal(attr(page, /<meta property="og:url" content="([^"]+)"/), urlFor(r), r)
      assert.doesNotMatch(page, /<meta name="robots" content="[^"]*noindex/, r)
      if (r !== '/') {
        assert.equal(attr(page, /<meta property="og:title" content="([^"]+)"/),
          attr(page, /<title[^>]*>([^<]+)</), r)
      }
    }
  })

  test('FAQ structured data matches questions shown on the same page', () => {
    const withFaq = []
    for (const r of ROUTES) {
      const page = html(r)
      const faqs = [...page.matchAll(LD_JSON)].map((m) => JSON.parse(m[1]))
        .filter((b) => b['@type'] === 'FAQPage')
      assert.ok(faqs.length <= 1, `${r} has ${faqs.length} FAQ blocks`)
      if (!faqs.length) continue
      withFaq.push(r)
      const text = visibleText(page)
      for (const q of faqs[0].mainEntity) {
        assert.ok(text.includes(squash(q.name)), `${r}: ${q.name}`)
        assert.ok(text.includes(squash(q.acceptedAnswer.text)), `${r}: answer to ${q.name}`)
      }
    }
    for (const r of WITH_FAQ) assert.ok(withFaq.includes(r), `${r} has no FAQ data`)
  })

  test('ranking pages keep their length and links', () => {
    for (const [r, want] of Object.entries(DEPTH)) {
      const page = html(r)
      const words = visibleText(page).split(' ').filter(Boolean).length
      assert.ok(words >= want.words, `${r}: ${words} words`)
      for (const l of want.links) assert.ok(page.includes(`href="${l}"`), `${r} -> ${l}`)
    }
  })

  test('situation pages open on Formal with their own placeholder', () => {
    for (const [r, placeholder] of Object.entries(SITUATIONS)) {
      const page = html(r)
      const pressed = [...page.matchAll(/<button[^>]*aria-pressed="true"[^>]*>([^<]+)<\/button>/g)]
        .map((m) => m[1].trim())
      assert.ok(pressed.includes('Formal'), `${r}: ${pressed}`)
      assert.ok(page.includes(`placeholder="${placeholder}"`), r)
    }
  })

  test('situation page snippets fit in search results', () => {
    const titles = SITUATION_PAGES.map((r) => attr(html(r), /<title[^>]*>([^<]+)</))
    assert.equal(new Set(titles).size, titles.length)
    for (const t of titles) assert.ok(t.length <= 60, t)
    for (const r of SITUATION_PAGES) {
      const d = attr(html(r), /<meta name="description" content="([^"]+)"/)
      assert.ok(d.length >= 110 && d.length <= 160, `${r}: ${d.length} chars`)
    }
  })

  test('the sitemap lists every page once, with a valid date', () => {
    const sitemap = readFileSync(join(DIST, 'sitemap.xml'), 'utf8')
    const urls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1])
    assert.deepEqual([...urls].sort(), ROUTES.map(urlFor).sort())
    const dates = [...sitemap.matchAll(/<lastmod>([^<]+)<\/lastmod>/g)].map((m) => m[1])
    assert.equal(dates.length, urls.length)
    const today = new Date().toISOString().slice(0, 10)
    for (const d of dates) assert.ok(/^\d{4}-\d{2}-\d{2}$/.test(d) && d <= today, d)
  })

  test('internal links lead to a page, not a redirect', () => {
    const app = source('src/App.tsx')
    const redirects = new Set([...app.matchAll(/path="([^"]+)" element={<Navigate/g)]
      .map((m) => m[1]))
    const routes = [
      ...[...app.matchAll(/path="([^"]+)"/g)].map((m) => m[1]),
      ...[...source('src/pageRoutes.ts').matchAll(/\['(\/[^']*)'/g)].map((m) => m[1]),
    ]
    const patterns = routes.filter((r) => r.includes(':'))
      .map((r) => new RegExp(`^${r.replace(/:[^/]+/g, '[^/]+')}$`))
    const isPage = (p) => routes.includes(p) || patterns.some((re) => re.test(p))
    const isFile = (p) => existsSync(join(DIST, p)) && statSync(join(DIST, p)).isFile()
    for (const r of ROUTES) {
      for (const [, href] of html(r).matchAll(/<a [^>]*href="(\/[^"#?]*)/g)) {
        const p = href.replace(/\/+$/, '') || '/'
        if (isFile(p.slice(1))) continue
        assert.ok(!redirects.has(p), `${r} links to ${p}, which redirects`)
        assert.ok(isPage(p), `${r} links to ${p}, which is not a page`)
      }
    }
  })

  test('favicon.ico holds 16, 32 and 48 px images', () => {
    const ico = readFileSync(join(DIST, 'favicon.ico'))
    const sizes = Array.from({ length: ico.readUInt16LE(4) }, (_, i) => ico[6 + i * 16] || 256)
    assert.deepEqual(sizes.sort((a, b) => a - b), [16, 32, 48])
  })
})

describe('head tags in the browser', { skip: noDist }, () => {
  let server, browser, page, SITE

  const head = () => page.evaluate(() => {
    const all = (s, a) => [...document.querySelectorAll(s)].map((el) => el.getAttribute(a))
    return {
      canonical: all('link[rel="canonical"]', 'href'),
      description: all('meta[name="description"]', 'content').length,
      robots: all('meta[name="robots"]', 'content'),
      ogUrl: all('meta[property="og:url"]', 'content'),
    }
  })
  const settled = (fn, arg) => page.waitForFunction(fn, { timeout: 5000 }, arg)
  const canonicalIs = (url) => settled((u) =>
    document.querySelector('link[rel="canonical"]')?.getAttribute('href') === u, url)
  const noindexed = () => settled(() =>
    /noindex/.test(document.querySelector('meta[name="robots"]')?.content))
  const expectHead = async (url) => {
    await canonicalIs(url)
    const h = await head()
    assert.deepEqual(h.canonical, [url])
    assert.deepEqual(h.ogUrl, [url])
    assert.equal(h.description, 1)
    assert.equal(h.robots.length, 1)
  }
  const visit = async (path) => {
    await page.goto(server.origin + path, { waitUntil: 'networkidle0' })
    await hydrated(page)
  }
  const navigate = (path) => page.evaluate((p) => {
    history.pushState({}, '', p)
    dispatchEvent(new PopStateEvent('popstate'))
  }, path)

  before(async () => {
    SITE = attr(html('/'), /<link rel="canonical" href="([^"]+)"/)
    server = await serveDist()
    browser = await launch()
    page = await openPage(browser, server.origin)
  })
  after(async () => {
    await browser?.close()
    await server?.close()
  })

  test('one canonical after hydration and after in-app navigation', async () => {
    await visit('/tone-changer')
    await expectHead(SITE + '/tone-changer')
    await navigate('/')
    await expectHead(SITE)
    await navigate('/blog/change-tone-guide')
    await expectHead(SITE + '/blog/change-tone-guide')
  })

  test('an unknown address shows a noindex not-found page', async () => {
    await visit('/no-such-page-here')
    await settled(() => document.title === 'Page not found | ToneSwap')
    await noindexed()
    const { robots } = await head()
    assert.equal(robots.length, 1)
    assert.match(robots[0], /noindex/)
  })

  test('an app page has one noindex robots tag', async () => {
    await visit('/auth')
    await noindexed()
    const { robots } = await head()
    assert.equal(robots.length, 1)
    assert.match(robots[0], /noindex/)
  })
})
