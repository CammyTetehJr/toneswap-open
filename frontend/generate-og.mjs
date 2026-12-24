/**
 * Generates public/og-image.png (1200x630, at 1x DPR so crawlers accept the
 * size) from og-image.html.
 *
 * Usage: node generate-og.mjs
 *
 * Regenerate whenever index.html bumps the og-image cache version (?v=N).
 */

import puppeteer from 'puppeteer'
import { join, dirname } from 'path'
import { fileURLToPath } from 'url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const HTML_PATH = join(__dirname, 'og-image.html')
const OUT_PATH  = join(__dirname, 'public', 'og-image.png')

const WIDTH = 1200
const HEIGHT = 630

async function generate() {
  const browser = await puppeteer.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  })

  const page = await browser.newPage()
  await page.setViewport({ width: WIDTH, height: HEIGHT, deviceScaleFactor: 1 })
  await page.goto('file://' + HTML_PATH, { waitUntil: 'networkidle0' })
  await new Promise(r => setTimeout(r, 1000))
  await page.screenshot({
    path: OUT_PATH,
    type: 'png',
    clip: { x: 0, y: 0, width: WIDTH, height: HEIGHT },
  })
  await page.close()
  await browser.close()

  console.log(`og-image.png saved (${WIDTH}x${HEIGHT})`)
}

generate().catch(err => {
  console.error('Failed:', err.message)
  process.exit(1)
})
