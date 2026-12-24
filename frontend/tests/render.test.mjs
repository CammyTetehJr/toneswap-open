import { test } from 'node:test'
import assert from 'node:assert/strict'
import { load } from './helpers.mjs'

const RETIRED = ['Article', 'Narrative', 'Blog Post', 'Pitch', 'Work Email', 'Quick Reply']
const PRO_STYLES = ['Research paper', 'Discussion post', 'Email to professor', 'Thesis section']

// The signed-in user comes from a stub, so no auth or API code runs.
const stubs = {
  auth: 'export const useAuth = () => ({ user: globalThis.__user })',
  api: 'export const statsApi = { get: () => new Promise(() => {}) }; export const creditsApi = {}',
  toast: 'export default { error() {} }',
}
const stubPlugin = {
  name: 'stubs',
  setup(b) {
    const stub = (path) => () => ({ path, namespace: 'stub' })
    b.onResolve({ filter: /context\/AuthContext$/ }, stub('auth'))
    b.onResolve({ filter: /lib\/api$/ }, stub('api'))
    b.onResolve({ filter: /^react-hot-toast$/ }, stub('toast'))
    b.onLoad({ filter: /.*/, namespace: 'stub' }, (a) => ({ contents: stubs[a.path] }))
  },
}

const { renderUpgrade } = await load(`
  import React from 'react'
  import { renderToStaticMarkup } from 'react-dom/server'
  import { MemoryRouter } from 'react-router-dom'
  import UpgradeModal from './src/components/UpgradeModal'
  export const renderUpgrade = (user) => {
    globalThis.__user = user
    // React Router's useLayoutEffect warns on every server render.
    const error = console.error
    console.error = (msg, ...rest) => {
      if (!String(msg).includes('useLayoutEffect')) error(msg, ...rest)
    }
    try {
      return renderToStaticMarkup(React.createElement(MemoryRouter, null,
        React.createElement(UpgradeModal, { reason: 'pro_feature', onClose() {} })))
    } finally {
      console.error = error
    }
  }
`, {
  loader: 'tsx',
  plugins: [stubPlugin],
  define: {
    'import.meta.env.VITE_POSTHOG_KEY': '""',
    'import.meta.env.PROD': 'false',
    'import.meta.env.DEV': 'false',
  },
})

test('a guest who picks a Pro style is offered the free trial, not paid plans', () => {
  const html = renderUpgrade(null)
  assert.ok(html.includes('14 days'))
  assert.ok(html.includes('No credit card'))
  assert.ok(html.includes('href="/auth?mode=signup"'))
  assert.ok(!html.includes('href="/pricing"'))
  assert.doesNotMatch(html, /Go Pro|See Pro plans/)
})

test('a signed-in free user who picks a Pro style is offered Pro', () => {
  const html = renderUpgrade({ id: 1, email: 'a@example.com', is_pro: false, on_trial: false })
  assert.ok(html.includes('Go Pro'))
})

test('the upgrade modal names the real Pro styles only, without dashes', () => {
  const user = { id: 1, email: 'a@example.com', is_pro: false, on_trial: false }
  for (const html of [renderUpgrade(null), renderUpgrade(user)]) {
    for (const label of PRO_STYLES) assert.ok(html.includes(label), label)
    for (const label of RETIRED) assert.ok(!html.includes(label), label)
    assert.doesNotMatch(html, /[–—]/)
  }
})
