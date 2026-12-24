import { Suspense, type ReactNode } from 'react'
import { useVersionCheck } from './lib/useVersionCheck'
import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { Toaster } from 'react-hot-toast'
import { HelmetProvider } from 'react-helmet-async'
import { GoogleOAuthProvider } from '@react-oauth/google'
import { AuthProvider } from './context/AuthContext'
import { ThemeProvider } from './context/ThemeContext'
import Navbar from './components/Navbar'
import ErrorBoundary from './components/ErrorBoundary'
import Home from './pages/Home'
// Auth is loaded eagerly: lazy loading it caused a blank-screen delay on iOS tap.
import Auth from './pages/Auth'
import { PAGE_ROUTES, NotFoundPage } from './pageRoutes'

function UpdateBanner() {
  const isStale = useVersionCheck()
  if (!isStale) return null
  return (
    <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 flex items-center gap-4 px-5 py-3 bg-txt text-bg font-sans text-xs shadow-xl rounded-sm whitespace-nowrap">
      <span>A new version is available.</span>
      <button
        onClick={() => window.location.reload()}
        className="underline underline-offset-2 hover:opacity-70 transition-opacity"
      >
        Refresh to update
      </button>
    </div>
  )
}

const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID

// Google's script loads only when sign-in with Google is configured.
function GoogleAuth({ children }: { children: ReactNode }) {
  return GOOGLE_CLIENT_ID ? <GoogleOAuthProvider clientId={GOOGLE_CLIENT_ID}>{children}</GoogleOAuthProvider> : <>{children}</>
}

export default function App() {
  return (
    <HelmetProvider>
    <GoogleAuth>
    <ThemeProvider>
    <AuthProvider>
      <BrowserRouter>
        <Navbar />
        <UpdateBanner />
        <ErrorBoundary>
        <Suspense fallback={null}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/auth" element={<Auth />} />
            {PAGE_ROUTES.map(([path, Page]) => <Route key={path} path={path} element={<Page />} />)}
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </Suspense>
        </ErrorBoundary>
        <Toaster
          position="top-right"
          toastOptions={{
            style: {
              background: 'rgb(var(--color-surface))',
              color: 'rgb(var(--color-text))',
              border: '1px solid rgb(var(--color-border) / 0.07)',
              borderRadius: '12px',
              fontSize: '14px',
            },
            success: {
              iconTheme: { primary: 'rgb(var(--color-text))', secondary: 'rgb(var(--color-bg))' },
            },
            error: {
              iconTheme: { primary: '#f87171', secondary: 'rgb(var(--color-bg))' },
            },
          }}
        />
      </BrowserRouter>
    </AuthProvider>
    </ThemeProvider>
    </GoogleAuth>
    </HelmetProvider>
  )
}
