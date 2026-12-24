import type { UserInfo } from './api'

// The backend decides who is Pro and sends is_pro. Feature gates read these
// helpers; billing UI reads subscription_status, since a trial user has nothing
// to manage and must still be able to check out.

export function hasProAccess(user: UserInfo | null | undefined): boolean {
  return !!user?.is_pro
}

const PAYING = ['active', 'trialing', 'past_due']

/** Subscribed to Pro, as opposed to on the trial. */
export function isPaying(user: UserInfo | null | undefined): boolean {
  return PAYING.includes(user?.subscription_status ?? '')
}

export function onTrial(user: UserInfo | null | undefined): boolean {
  return !!user?.on_trial
}

/** Whole days left in the trial, counting a partial day as one. 0 when off trial. */
export function trialDaysLeft(user: UserInfo | null | undefined): number {
  if (!user?.on_trial || !user.trial_ends_at) return 0
  const ms = new Date(user.trial_ends_at.endsWith('Z') ? user.trial_ends_at : user.trial_ends_at + 'Z').getTime() - Date.now()
  return Math.max(0, Math.ceil(ms / 86_400_000))
}

// Match free_word_limit and paid_word_limit in backend/app/config.py.
export const FREE_WORD_LIMIT = 300
export const PRO_WORD_LIMIT = 3000

export function guestLeftText(remaining: number): string {
  if (remaining <= 0) return 'That was your last free rewrite today without an account.'
  return `${remaining} free ${remaining === 1 ? 'rewrite' : 'rewrites'} left today without an account.`
}
