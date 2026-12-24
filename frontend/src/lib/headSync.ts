// index.html carries the homepage's head tags. react-helmet-async adds a page's
// own tags (data-rh) but leaves the template's in place, which would give every
// page two canonicals. This keeps one of each tag, the page's own when it set
// one, and points the share tags at the page. It also runs in the prerender.

import { SITE_URL as SITE } from './site'

const KEYS = [
  'link[rel="canonical"]',
  'meta[name="description"]',
  'meta[name="robots"]',
  'meta[name="keywords"]',
  'meta[property="og:type"]',
  'meta[property="og:url"]',
  'meta[property="og:title"]',
  'meta[property="og:description"]',
  'meta[name="twitter:card"]',
  'meta[name="twitter:title"]',
  'meta[name="twitter:description"]',
]

// Sets a template tag's content, unless the page set that tag itself.
function setDefault(selector: string, value: string | null | undefined) {
  const el = document.head.querySelector(`${selector}:not([data-rh])`)
  if (el && value && el.getAttribute('content') !== value) el.setAttribute('content', value)
}

const SHARE = [
  'meta[property="og:url"]',
  'meta[property="og:title"]',
  'meta[property="og:description"]',
  'meta[name="twitter:title"]',
  'meta[name="twitter:description"]',
]
// The template's share copy as served, so moving back to the homepage
// within the app restores it.
const homeShare = new Map<string, string | null>()

function sync() {
  const head = document.head
  for (const key of KEYS) {
    if (!head.querySelector(`${key}[data-rh]`)) continue
    head.querySelectorAll(`${key}:not([data-rh])`).forEach(el => el.remove())
  }

  // The homepage keeps the share copy written for it in index.html when the
  // visit started there; otherwise it gets its own title and description.
  const canonical = head.querySelector('link[rel="canonical"]')?.getAttribute('href')
  if (!canonical) return
  if (canonical.replace(/\/+$/, '') === SITE && homeShare.size) {
    homeShare.forEach((value, selector) => setDefault(selector, value))
    return
  }
  const description = head.querySelector('meta[name="description"]')?.getAttribute('content')
  setDefault('meta[property="og:url"]', canonical)
  setDefault('meta[property="og:title"]', document.title)
  setDefault('meta[name="twitter:title"]', document.title)
  setDefault('meta[property="og:description"]', description)
  setDefault('meta[name="twitter:description"]', description)
}

export function startHeadSync() {
  // A prerendered page other than / already has its own share copy.
  if (!document.documentElement.getAttribute('data-prerendered-path')?.replace(/^\/$/, '')) {
    for (const selector of SHARE) homeShare.set(selector, document.head.querySelector(selector)?.getAttribute('content') ?? null)
  }
  sync()
  // Helmet writes the head after each render and on every navigation. Only
  // child and text changes are watched, so sync's own attribute writes do
  // not trigger it again, and its removals settle on the next pass.
  new MutationObserver(sync).observe(document.head, { childList: true, subtree: true, characterData: true })
}
