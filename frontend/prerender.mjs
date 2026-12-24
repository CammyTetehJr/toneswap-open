/**
 * Pre-renders public routes to dist/{route}/index.html after `vite build`, so
 * the backend serves real HTML instead of an empty JS shell.
 * Runs as part of `npm run build`.
 */

import puppeteer from 'puppeteer'
import { spawn, execFileSync } from 'child_process'
import { writeFileSync, mkdirSync, copyFileSync, readFileSync, existsSync } from 'fs'
import { join, dirname } from 'path'
import { fileURLToPath } from 'url'
import { loadEnv } from 'vite'

const __dirname = dirname(fileURLToPath(import.meta.url))
const FRONTEND_DIR = __dirname
const DIST_DIR = join(FRONTEND_DIR, 'dist')
const PORT = 4174
const SITE_URL = (loadEnv('production', FRONTEND_DIR, 'VITE_').VITE_SITE_URL || 'http://localhost:8000').replace(/\/+$/, '')

// Public routes only: signed-in pages need user data.
const ROUTES = [
  '/',
  '/paraphrase-tool',
  '/professional-email-rewriter',
  '/rewrite-in-my-voice',
  '/tone-changer',
  '/email-tone-checker',
  '/email/say-no',
  '/email/follow-up',
  '/email/apology',
  '/email/ask-politely',
  '/email/reply',
  '/essay-rewriter',
  '/rewrite/email',
  '/rewrite/slack-message',
  '/rewrite/cover-letter',
  '/rewrite/performance-review',
  '/rewrite/cold-email',
  '/blog',
  '/blog/change-tone-guide',
  '/blog/email-rewrite-checklist',
  '/blog/soften-blunt-message',
  '/blog/confident-emails',
  '/blog/ai-writing-patterns',
  '/pricing',
]

function waitForPort(port, timeout = 15000) {
  const start = Date.now()
  return new Promise((resolve, reject) => {
    const check = async () => {
      try {
        await fetch(`http://localhost:${port}`)
        resolve()
      } catch {
        if (Date.now() - start > timeout) {
          reject(new Error(`Preview server on :${port} did not start within ${timeout}ms`))
        } else {
          setTimeout(check, 300)
        }
      }
    }
    check()
  })
}

async function prerender() {
  console.log('\nPre-rendering routes...')

  // Keep the unrendered shell before dist/index.html becomes the Home page:
  // the backend serves it for every route that is not prerendered.
  copyFileSync(join(DIST_DIR, 'index.html'), join(DIST_DIR, '_shell.html'))

  // Detached, so the whole process group can be killed at the end.
  const server = spawn(
    'npx',
    ['vite', 'preview', '--port', String(PORT), '--host', 'localhost'],
    { cwd: FRONTEND_DIR, stdio: 'pipe', detached: true },
  )
  server.on('error', err => { throw err })

  try {
    await waitForPort(PORT)

    // The headless shell keeps firing animation frames with nothing on
    // screen. New headless stops them while a Mac's display sleeps, and
    // react-helmet-async writes the head on the next frame.
    const browser = await puppeteer.launch({
      headless: 'shell',
      args: [
        '--no-sandbox',             // needed on Linux servers without user namespaces
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',  // avoids crashes when /dev/shm is small
      ],
    })

    try {
      for (const route of ROUTES) {
        const page = await browser.newPage()

        // A fixed color scheme, so the output does not depend on the build
        // machine. The inline script in index.html applies the user's theme.
        await page.emulateMediaFeatures([
          { name: 'prefers-color-scheme', value: 'light' },
        ])

        // __TS_PRERENDER__ makes live components hold their first frame, so
        // the saved HTML matches the client's first render. Storage is cleared
        // so every snapshot is the first-visit view.
        await page.evaluateOnNewDocument(() => {
          window.__TS_PRERENDER__ = true
          try { localStorage.clear(); sessionStorage.clear() } catch { /* storage blocked */ }
        })

        // The backend is not running during the build.
        await page.setRequestInterception(true)
        page.on('request', req => {
          req.url().includes('/api/') ? req.abort() : req.continue()
        })

        await page.goto(`http://localhost:${PORT}${route}`, {
          waitUntil: 'domcontentloaded',
        })

        // Time for React and react-helmet-async to finish rendering.
        await new Promise(r => setTimeout(r, 1500))

        // Make sure the page drew itself (its own canonical, and only that
        // one): a stalled browser can leave the homepage it loaded through.
        // Fail the build rather than save a copy of the homepage.
        const want = `${SITE_URL}${route === '/' ? '' : route}`
        try {
          await page.waitForFunction(
            url => {
              const c = document.querySelectorAll('link[rel="canonical"]')
              return c.length === 1 && c[0].getAttribute('href') === url
            },
            { timeout: 10000, polling: 200 },
            want,
          )
        } catch {
          throw new Error(`${route} did not render its own canonical (${want}); not saving a wrong page`)
        }

        // Stamp the route, so the pre-paint script in index.html can hide a
        // snapshot served for another route. Routes after / load through the
        // home snapshot, so clear its stamp and hold class first.
        await page.evaluate(() => {
          document.documentElement.removeAttribute('data-prerendered-path')
          document.documentElement.classList.remove('ts-hold')
        })
        const html = (await page.content()).replace('<html', `<html data-prerendered-path="${route}"`)
        await page.close()

        if (route === '/') {
          writeFileSync(join(DIST_DIR, 'index.html'), html)
        } else {
          const dir = join(DIST_DIR, route.slice(1))
          mkdirSync(dir, { recursive: true })
          writeFileSync(join(dir, 'index.html'), html)
        }

        console.log(`  ${route}`)
      }
    } finally {
      await browser.close()
    }
  } finally {
    try { process.kill(-server.pid, 'SIGTERM') } catch { /* already dead */ }
  }

  console.log('Pre-rendering complete.\n')
}

// Every address the app answers, for the server (backend/app/main.py): it
// serves the app for these, 301s the redirects, and 404s anything else.
// Read from the router itself so the two cannot drift.
function writeRoutes() {
  const app = readFileSync(join(FRONTEND_DIR, 'src', 'App.tsx'), 'utf8')
  const pages = readFileSync(join(FRONTEND_DIR, 'src', 'pageRoutes.ts'), 'utf8')
  const redirects = Object.fromEntries(
    [...app.matchAll(/path="([^"]+)" element={<Navigate to="([^"]+)"/g)].map(m => [m[1], m[2]])
  )
  const routes = [
    ...[...app.matchAll(/path="([^"]+)"/g)].map(m => m[1]),
    ...[...pages.matchAll(/\['(\/[^']*)'/g)].map(m => m[1]),
  ].filter(p => p !== '*' && !(p in redirects))
  writeFileSync(join(DIST_DIR, '_routes.json'), JSON.stringify({ routes: [...new Set(routes)], redirects }, null, 1))
}

// dist/sitemap.xml with <lastmod> from the page source file's last git
// commit. No date rather than a wrong one. public/sitemap.xml is the page list.
function writeSitemap() {
  const src = join(FRONTEND_DIR, 'src')
  const pages = readFileSync(join(src, 'pageRoutes.ts'), 'utf8')
  const files = Object.fromEntries(
    [...pages.matchAll(/const (\w+) = lazyPage\(\(\) => import\((?:\/\*[^*]*\*\/ )?'\.\/([^']+)'\)\)/g)].map(m => [m[1], m[2]])
  )
  const fileFor = Object.fromEntries(
    [...pages.matchAll(/\['(\/[^']*)', (\w+)\]/g)].map(m => [m[1], files[m[2]]])
  )
  fileFor['/'] = 'pages/Home'
  const lastmod = route => {
    const file = fileFor[route]
    if (!file) return null
    try {
      const date = execFileSync('git', ['log', '-1', '--format=%cs', '--', `src/${file}.tsx`], { cwd: FRONTEND_DIR, encoding: 'utf8' }).trim()
      if (/^\d{4}-\d{2}-\d{2}$/.test(date)) return date
      // A page file with no history yet is new: it changed today.
      return existsSync(join(src, `${file}.tsx`)) ? new Date().toISOString().slice(0, 10) : null
    } catch {
      return null
    }
  }
  const xml = readFileSync(join(FRONTEND_DIR, 'public', 'sitemap.xml'), 'utf8').replace(
    /<loc>%VITE_SITE_URL%([^<]*)<\/loc>/g,
    (_tag, path) => {
      const tag = `<loc>${SITE_URL}${path}</loc>`
      const date = lastmod(path || '/')
      return date ? `${tag}\n    <lastmod>${date}</lastmod>` : tag
    }
  )
  writeFileSync(join(DIST_DIR, 'sitemap.xml'), xml)
}

writeRoutes()
writeSitemap()
prerender()
  .then(() => process.exit(0))
  .catch(err => {
    console.error('Pre-rendering failed:', err.message)
    process.exit(1)
  })
