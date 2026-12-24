import { readFileSync, writeFileSync, existsSync } from 'fs'
import { join } from 'path'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'

// Fills in the URL of the main font file (hashed at build) for the pre-paint
// script in index.html, which preloads it for returning visitors only.
function fontUrl(): Plugin {
  const file = 'schibsted-grotesk-latin-wght-normal'
  return {
    name: 'ts-font-url',
    transformIndexHtml: {
      order: 'post',
      handler(html, ctx) {
        const asset = ctx.bundle && Object.values(ctx.bundle).find(f => f.fileName.includes(file) && f.fileName.endsWith('.woff2'))
        const url = asset ? '/' + asset.fileName : `/src/assets/fonts/${file}.woff2`
        return html.replaceAll('__TS_FONT_URL__', url)
      },
    },
  }
}

// Fills in %VITE_SITE_URL% in the text files copied from public/ (index.html
// gets Vite's own env replacement).
function siteUrlInPublicFiles(): Plugin {
  let outDir = 'dist'
  let site = ''
  return {
    name: 'ts-site-url',
    apply: 'build',
    configResolved(config) {
      outDir = config.build.outDir
      site = String(config.env.VITE_SITE_URL || 'http://localhost:8000').replace(/\/+$/, '')
    },
    closeBundle() {
      for (const name of ['sitemap.xml', 'robots.txt', 'llms.txt']) {
        const file = join(outDir, name)
        if (existsSync(file)) writeFileSync(file, readFileSync(file, 'utf8').replaceAll('%VITE_SITE_URL%', site))
      }
    },
  }
}

export default defineConfig({
  plugins: [react(), fontUrl(), siteUrlInPublicFiles()],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:8000',
        changeOrigin: true,
      },
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          'react-vendor': ['react', 'react-dom', 'react-router-dom'],
        },
      },
    },
  },
})
