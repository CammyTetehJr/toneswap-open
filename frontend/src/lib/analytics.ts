// PostHog wrapper: all event tracking goes through here.

declare global {
  interface Window {
    posthog?: {
      capture: (
        event: string,
        properties?: Record<string, unknown>,
        options?: { transport?: 'XHR' | 'fetch' | 'sendBeacon' },
      ) => void
      identify: (id: string, properties?: Record<string, unknown>) => void
      reset: () => void
    }
  }
}

export type UpgradeTrigger = 'guest_limit' | 'daily_limit' | 'pro_feature'

function capture(event: string, properties?: Record<string, unknown>) {
  window.posthog?.capture(event, properties)
}

// For events fired right before a navigation. posthog-js batches by default,
// so a capture() followed by a redirect usually loses the event; sendBeacon
// survives unload.
function captureBeforeNavigate(event: string, properties?: Record<string, unknown>) {
  window.posthog?.capture(event, properties, { transport: 'sendBeacon' })
}

function identify(userId: number, email: string, plan: string, subscriptionStatus?: string | null) {
  window.posthog?.identify(String(userId), {
    email,
    plan,
    subscription_status: subscriptionStatus ?? null,
  })
}

function reset() {
  window.posthog?.reset()
}

export const analytics = {
  signup: (method: 'email' | 'google') => capture('user_signed_up', { method }),
  login: (method: 'email' | 'google') => capture('user_logged_in', { method }),
  logout: () => { capture('user_logged_out'); reset() },

  // Guest signup card shown after a rewrite.
  signupNudgeShown: (surface: string) => capture('signup_nudge_shown', { surface }),
  signupNudgeClicked: (surface: string) => captureBeforeNavigate('signup_nudge_clicked', { surface }),
  // The visitor left the homepage example for their own draft. `trigger`: paste,
  // click, focus or a button; `during`: the example's state at the time.
  homeTryOwn: (trigger: string, during: string) => capture('home_try_own', { trigger, during }),

  // The public email tone checker.
  toneChecked: (props: { words: number; tone: string; issues: number; signed_in: boolean }) => capture('tone_checked', props),
  toneCheckNext: (next: 'fix', signedIn: boolean) => capture('tone_check_next', { next, signed_in: signedIn }),

  identify,

  // check_missing: items from the draft that the rewrite dropped.
  rewrite: (tone: string, genre?: string, situation?: string | null, extra?: {
    intent?: string; has_instruction?: boolean; surface?: string
    next?: boolean; has_read?: boolean; check_missing?: number | null; question_dropped?: boolean; streamed?: boolean; on_example?: boolean
  }) =>
    capture('rewrite_completed', { tone, genre, situation: situation ?? null, ...extra }),
  firstRewrite: () => capture('first_rewrite_completed'),
  // The kept-rewrite signal. via: the Copy button or a manual select-and-copy.
  resultCopied: (surface: string, props?: { via?: 'button' | 'select'; signed_in?: boolean; place?: string }) => capture('result_copied', { surface, ...props }),

  // source: 'manual' (pasted on /voice), 'auto' (collected from a rewrite) or
  // 'save_style' (a rewrite the user saved). total_samples only for 'manual'.
  voiceSampleAdded: (source: 'manual' | 'auto' | 'save_style', totalSamples?: number) =>
    capture('voice_sample_added', { source, total_samples: totalSamples ?? null }),
  saveStyleToggled: (state: 'saved' | 'unsaved', surface: 'editor' | 'history' | 'voice_page' | 'workspace') =>
    capture('save_style_toggled', { state, surface }),

  // Paid funnel: upgrade_prompt_shown -> upgrade_prompt_clicked / upgrade_clicked
  // -> checkout_started (redirecting to Stripe) -> upgrade_completed (server).
  // checkout_failed: we never got a Stripe URL.
  upgradePromptShown: (trigger: UpgradeTrigger) => capture('upgrade_prompt_shown', { trigger }),
  upgradePromptClicked: (trigger: UpgradeTrigger) => captureBeforeNavigate('upgrade_prompt_clicked', { trigger }),
  // Signed-out clicks are sent to /auth first.
  upgradeClicked: (plan: 'monthly' | 'annual', surface: 'pricing' | 'upgrade_modal' | 'dashboard', signedIn: boolean) =>
    captureBeforeNavigate('upgrade_clicked', { plan, surface, signed_in: signedIn }),
  checkoutStarted: (plan: 'monthly' | 'annual', surface: 'pricing' | 'upgrade_modal' | 'dashboard') =>
    captureBeforeNavigate('checkout_started', { plan, surface }),
  checkoutFailed: (plan: 'monthly' | 'annual', surface: 'pricing' | 'upgrade_modal' | 'dashboard', reason: string) =>
    capture('checkout_failed', { plan, surface, reason }),
  // upgrade_completed comes from the Stripe webhook only; the browser may
  // never come back from Stripe, and a client twin would double-count.
}
