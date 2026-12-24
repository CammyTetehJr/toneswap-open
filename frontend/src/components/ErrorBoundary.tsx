import { Component, type ReactNode } from 'react'

interface Props {
  children: ReactNode
}

interface State {
  hasError: boolean
  reloading: boolean
}

function isChunkError(error: Error): boolean {
  return (
    error.name === 'ChunkLoadError' ||
    error.message?.includes('dynamically imported module') ||
    error.message?.includes('Loading chunk') ||
    error.message?.includes('Importing a module script failed')
  )
}

export default class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, reloading: false }

  static getDerivedStateFromError(): State {
    return { hasError: true, reloading: false }
  }

  componentDidCatch(error: Error) {
    if (isChunkError(error) && !sessionStorage.getItem('ts_chunk_reload')) {
      sessionStorage.setItem('ts_chunk_reload', '1')
      this.setState({ reloading: true })
      window.location.reload()
    }
  }

  render() {
    if (this.state.reloading) return null

    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center px-4">
          <div className="text-center max-w-sm">
            <h1 className="text-xl font-bold text-txt mb-3">Something went wrong</h1>
            <p className="text-sm text-txt/60 mb-6">An unexpected error occurred. Try refreshing the page.</p>
            <button
              onClick={() => window.location.reload()}
              className="btn-primary text-sm px-6 py-2.5"
            >
              Refresh page
            </button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}
