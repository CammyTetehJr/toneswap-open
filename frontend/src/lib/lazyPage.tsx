import { lazy, type ComponentType } from 'react'

export interface LazyPage {
  (): JSX.Element
  preload: () => Promise<unknown>
}

// A lazily loaded page that can also be loaded before React's first render.
// Once its module is in, it renders directly instead of through React.lazy,
// so nothing suspends and the Suspense fallback (an empty page under the
// navigation bar) never replaces the skeleton or prerendered page on reload.
export function lazyPage(load: () => Promise<{ default: ComponentType }>): LazyPage {
  let Loaded: ComponentType | null = null
  let pending: Promise<unknown> | null = null
  const preload = () => {
    pending ??= load().then(
      (m) => { Loaded = m.default },
      (err) => { pending = null; throw err },
    )
    return pending
  }
  const Lazy = lazy(() => preload().then(() => ({ default: Loaded as ComponentType })))
  const Page = () => (Loaded ? <Loaded /> : <Lazy />)
  Page.preload = preload
  return Page
}
