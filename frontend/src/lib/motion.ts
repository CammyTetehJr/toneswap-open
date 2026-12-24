// Framer Motion's reduced-motion setting, applied inside each lazily loaded
// component that animates, so the app shell never has to load Framer Motion.
// iOS always gets reduced motion: WebKit is slow at JS animation, so elements
// jump straight to their final state there.
const isIOS = typeof navigator !== 'undefined' && /iPad|iPhone|iPod/.test(navigator.userAgent)

export const reducedMotion = isIOS ? 'always' : 'user'
