import { matchPath } from 'react-router-dom'
import { lazyPage, type LazyPage } from './lib/lazyPage'

// Lazily loaded pages. Home and Auth are imported eagerly in App.tsx.
const Dashboard = lazyPage(() => import(/* @vite-prefetch */ './pages/Dashboard'))
const History = lazyPage(() => import(/* @vite-prefetch */ './pages/History'))
const SharedRewrite = lazyPage(() => import(/* @vite-prefetch */ './pages/SharedRewrite'))
const Settings = lazyPage(() => import('./pages/Settings'))
const ForgotPassword = lazyPage(() => import('./pages/ForgotPassword'))
const ResetPassword = lazyPage(() => import('./pages/ResetPassword'))
const VoicePage = lazyPage(() => import(/* @vite-prefetch */ './pages/VoicePage'))
const VoiceDNA = lazyPage(() => import(/* @vite-prefetch */ './pages/VoiceDNA'))
const ParaphraseTool = lazyPage(() => import(/* @vite-prefetch */ './pages/ParaphraseTool'))
const ProfessionalEmailRewriter = lazyPage(() => import(/* @vite-prefetch */ './pages/ProfessionalEmailRewriter'))
const RewriteInMyVoice = lazyPage(() => import(/* @vite-prefetch */ './pages/RewriteInMyVoice'))
const ToneChanger = lazyPage(() => import(/* @vite-prefetch */ './pages/ToneChanger'))
const EmailToneChecker = lazyPage(() => import(/* @vite-prefetch */ './pages/EmailToneChecker'))
const EmailSituation = lazyPage(() => import(/* @vite-prefetch */ './pages/email/EmailSituation'))
const EssayRewriter = lazyPage(() => import(/* @vite-prefetch */ './pages/EssayRewriter'))
const RewriteEmail = lazyPage(() => import(/* @vite-prefetch */ './pages/rewrite/RewriteEmail'))
const RewriteSlack = lazyPage(() => import(/* @vite-prefetch */ './pages/rewrite/RewriteSlack'))
const RewriteCoverLetter = lazyPage(() => import(/* @vite-prefetch */ './pages/rewrite/RewriteCoverLetter'))
const RewritePerformanceReview = lazyPage(() => import(/* @vite-prefetch */ './pages/rewrite/RewritePerformanceReview'))
const RewriteColdEmail = lazyPage(() => import(/* @vite-prefetch */ './pages/rewrite/RewriteColdEmail'))
const BlogIndex = lazyPage(() => import(/* @vite-prefetch */ './pages/blog/BlogIndex'))
const ChangeToneGuide = lazyPage(() => import(/* @vite-prefetch */ './pages/blog/ChangeToneGuide'))
const EmailRewriteChecklist = lazyPage(() => import(/* @vite-prefetch */ './pages/blog/EmailRewriteChecklist'))
const SoftenBluntMessage = lazyPage(() => import(/* @vite-prefetch */ './pages/blog/SoftenBluntMessage'))
const ConfidentEmails = lazyPage(() => import(/* @vite-prefetch */ './pages/blog/ConfidentEmails'))
const AIWritingPatterns = lazyPage(() => import(/* @vite-prefetch */ './pages/blog/AIWritingPatterns'))
const Pricing = lazyPage(() => import(/* @vite-prefetch */ './pages/Pricing'))

// Any address no route matches (App's catch-all). Not in PAGE_ROUTES, so
// preloadRoute never fetches it for the homepage or /auth.
export const NotFoundPage = lazyPage(() => import('./pages/NotFound'))

// Every lazily loaded route, rendered by App and used by preloadRoute.
export const PAGE_ROUTES: [string, LazyPage][] = [
  ['/dashboard', Dashboard],
  ['/history', History],
  ['/share/:shareToken', SharedRewrite],
  ['/forgot-password', ForgotPassword],
  ['/reset-password', ResetPassword],
  ['/voice', VoicePage],
  ['/voice/share/:token', VoiceDNA],
  ['/settings', Settings],
  ['/paraphrase-tool', ParaphraseTool],
  ['/professional-email-rewriter', ProfessionalEmailRewriter],
  ['/rewrite-in-my-voice', RewriteInMyVoice],
  ['/tone-changer', ToneChanger],
  ['/email-tone-checker', EmailToneChecker],
  ['/essay-rewriter', EssayRewriter],
  ['/email/say-no', EmailSituation],
  ['/email/follow-up', EmailSituation],
  ['/email/apology', EmailSituation],
  ['/email/ask-politely', EmailSituation],
  ['/email/reply', EmailSituation],
  ['/rewrite/email', RewriteEmail],
  ['/rewrite/slack-message', RewriteSlack],
  ['/rewrite/cover-letter', RewriteCoverLetter],
  ['/rewrite/performance-review', RewritePerformanceReview],
  ['/rewrite/cold-email', RewriteColdEmail],
  ['/blog', BlogIndex],
  ['/blog/change-tone-guide', ChangeToneGuide],
  ['/blog/email-rewrite-checklist', EmailRewriteChecklist],
  ['/blog/soften-blunt-message', SoftenBluntMessage],
  ['/blog/confident-emails', ConfidentEmails],
  ['/blog/ai-writing-patterns', AIWritingPatterns],
  ['/pricing', Pricing],
]

// Loads the page for this path before React's first render (see main.tsx).
export function preloadRoute(pathname: string): Promise<unknown> {
  const hit = PAGE_ROUTES.find(([path]) => matchPath(path, pathname))
  return hit ? hit[1].preload() : Promise.resolve()
}
