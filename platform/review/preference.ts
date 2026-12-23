import type {Studio} from '../studio.ts'

// The cap is a preference for this browser. Only account-scoped ratings are
// counted. Missing account data must never fall back to the guest preference.
export function reviewLimitKey(studio: Studio) {
  const {accountKey} = studio.progress
  if (accountKey) return 'language-learning.account.review-limit.' + accountKey
  if (studio.sync.status() !== 'account') return 'language-learning.' + studio.reader.course.id + '.guest.review-limit'
  return undefined
}

export const limits = [1, 5, 10, 20, 30, 50]
export function reviewLimit(value: string | null) {
  return limits.includes(Number(value)) ? Number(value) : 0
}
