import { createRequire } from 'node:module'
import http from 'node:http'
import {
  existsSync, statSync, createReadStream, mkdtempSync, writeFileSync, rmSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join, extname } from 'node:path'
import { fileURLToPath } from 'node:url'

export const FRONTEND = fileURLToPath(new URL('..', import.meta.url))
export const DIST = join(FRONTEND, 'dist')
export const noDist = existsSync(join(DIST, 'index.html'))
  ? false
  : 'frontend/dist is not built (run npm run build)'

const require = createRequire(join(FRONTEND, 'package.json'))

let bundles, bundleCount = 0
const bundleFile = () => {
  if (!bundles) {
    bundles = mkdtempSync(join(tmpdir(), 'ts-test-'))
    process.on('exit', () => rmSync(bundles, { recursive: true, force: true }))
  }
  return join(bundles, `mod${bundleCount++}.cjs`)
}

// Bundles `source` (resolved from frontend/) and returns its exports. Loaded
// as CJS from a temp file because React's CJS build calls require().
export async function load(source, { loader = 'ts', plugins = [], define = {} } = {}) {
  const { build } = require('esbuild')
  const out = await build({
    stdin: { contents: source, resolveDir: FRONTEND, loader },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    write: false,
    jsx: 'automatic',
    logLevel: 'error',
    plugins,
    define,
  })
  const file = bundleFile()
  writeFileSync(file, out.outputFiles[0].text)
  return createRequire(import.meta.url)(file)
}

const TYPES = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.woff2': 'font/woff2',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.json': 'application/json',
}
const isFile = (p) => existsSync(p) && statSync(p).isFile()

export const json = (res, status, body) => {
  res.writeHead(status, { 'content-type': 'application/json' })
  res.end(JSON.stringify(body))
}

export const readBody = (req) => new Promise((resolve) => {
  let raw = ''
  req.on('data', (c) => { raw += c })
  req.on('end', () => resolve(raw ? JSON.parse(raw) : {}))
})

// Serves dist with the backend's SPA routing; /api/ and anything `api`
// claims goes to `api(req, res, path)`.
export async function serveDist(api = (req, res) => json(res, 401, {})) {
  const server = http.createServer((req, res) => {
    const path = decodeURIComponent(req.url.split('?')[0]).replace(/\/+$/, '') || '/'
    if (path.startsWith('/api/') || path.startsWith('/__')) return api(req, res, path)
    const p = path.slice(1)
    const file = p && isFile(join(DIST, p)) ? join(DIST, p)
      : p === '' ? join(DIST, 'index.html')
        : isFile(join(DIST, p, 'index.html')) ? join(DIST, p, 'index.html')
          : join(DIST, '_shell.html')
    res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' })
    createReadStream(file).pipe(res)
  })
  await new Promise((resolve) => server.listen(0, resolve))
  return {
    origin: `http://localhost:${server.address().port}`,
    close: () => new Promise((resolve) => server.close(resolve)),
  }
}

// headless: 'shell' because new headless stops animation frames while a
// Mac's display sleeps.
export const launch = () =>
  require('puppeteer').launch({ headless: 'shell', args: ['--no-sandbox'] })

export async function openPage(target, origin, viewport = { width: 1280, height: 900 }) {
  const page = await target.newPage()
  await page.setViewport(viewport)
  await page.setRequestInterception(true)
  page.on('request', (r) => (new URL(r.url()).origin === origin ? r.continue() : r.abort()))
  return page
}

export const clickButton = (page, label, selector = 'button') => page.evaluate((l, s) => {
  const b = [...document.querySelectorAll(s)]
    .find((el) => el.textContent.trim().startsWith(l) && el.offsetParent)
  b?.click()
  return Boolean(b)
}, label, selector)

export const waitForButton = (page, label, selector = 'button') => page.waitForFunction(
  (l, s) => [...document.querySelectorAll(s)]
    .some((el) => el.textContent.trim().startsWith(l) && el.offsetParent),
  { timeout: 5000 }, label, selector)

export const hydrated = async (page) => {
  await page.waitForFunction(() => Object.keys(document.getElementById('root'))
    .some((k) => k.startsWith('__reactContainer')), { timeout: 5000 })
  await page.evaluate(() => new Promise((r) => {
    requestAnimationFrame(() => requestAnimationFrame(r))
  }))
}

export const waitForText = (page, re) => page.waitForFunction(
  (source) => new RegExp(source).test(document.body.innerText),
  { timeout: 5000 }, re.source)
