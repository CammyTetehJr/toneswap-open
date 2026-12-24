/// <reference types="vite/client" />

interface Window {
  gtag?: (...args: unknown[]) => void
}

interface ImportMetaEnv {
  readonly VITE_GOOGLE_CLIENT_ID: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
