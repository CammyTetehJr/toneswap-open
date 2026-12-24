/**
 * Generates every icon from the ToneSwap mark (DESIGN.md "Logo"): favicon.ico,
 * apple-touch-icon and the PWA manifest icons.
 *
 * Two sources, the same drawing:
 * - public/favicon.svg: the 32-unit master, for 32 px and up.
 * - brand/mark-16.svg: the 16 px version placed by hand on the pixel grid,
 *   because shrinking the master to 16 px blurs it.
 *
 * Usage: node generate-icon.mjs   (needs ImageMagick's `magick` for the .ico)
 */

import puppeteer from 'puppeteer'
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'fs'
import { execFileSync } from 'child_process'
import { tmpdir } from 'os'
import { join, dirname } from 'path'
import { fileURLToPath } from 'url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const MARK_SVG = readFileSync(join(__dirname, 'public', 'favicon.svg'), 'utf8')
const MARK_16_SVG = readFileSync(join(__dirname, 'brand', 'mark-16.svg'), 'utf8')
const markFor = (size) => (size <= 16 ? MARK_16_SVG : MARK_SVG)

function makeMarkHTML(size) {
  return `<!DOCTYPE html><html><head><style>
* { margin:0; padding:0; box-sizing:border-box; } body { background: transparent; }
.icon { width:${size}px; height:${size}px; } .icon svg { width:100%; height:100%; display:block; }
</style></head><body><div class="icon">${markFor(size)}</div></body></html>`
}

async function renderIcon(browser, size) {
  const page = await browser.newPage()
  // At 1x, so each PNG has its nominal size: PWA manifests validate it.
  await page.setViewport({ width: size, height: size, deviceScaleFactor: 1 })
  await page.setContent(makeMarkHTML(size), { waitUntil: 'networkidle0' })
  const el = await page.$('.icon')
  const buf = await el.screenshot({ type: 'png', omitBackground: true })
  await page.close()
  return buf
}

async function generate() {
  const browser = await puppeteer.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  })

  const websiteIcons = [
    { name: 'web-app-manifest-512x512.png', size: 512 },
    { name: 'web-app-manifest-192x192.png', size: 192 },
    { name: 'apple-touch-icon.png', size: 180 },
    { name: 'favicon-96x96.png', size: 96 },
  ]

  console.log('Website icons:')
  for (const { name, size } of websiteIcons) {
    const buf = await renderIcon(browser, size)
    writeFileSync(join(__dirname, 'public', name), buf)
    console.log(`  ${name} (${size}x${size})`)
  }

  // favicon.ico: real 16, 32 and 48 px renders, not one image shrunk.
  const tmp = mkdtempSync(join(tmpdir(), 'ts-ico-'))
  const icoParts = []
  for (const size of [16, 32, 48]) {
    const part = join(tmp, `${size}.png`)
    writeFileSync(part, await renderIcon(browser, size))
    icoParts.push(part)
  }
  await browser.close()
  execFileSync('magick', [...icoParts, join(__dirname, 'public', 'favicon.ico')])
  rmSync(tmp, { recursive: true, force: true })
  console.log('\nfavicon.ico (16, 32, 48)')
}

generate().catch(err => {
  console.error('Failed:', err.message)
  process.exit(1)
})
