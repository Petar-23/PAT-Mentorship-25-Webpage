import 'server-only'

export const WHOP_API_TIMEOUT_MS = 8_000
const WHOP_REVIEWS_URL = 'https://api.whop.com/api/v1/reviews'
const MAX_PAGES = 20

export type NormalizedWhopReview = {
  id: string
  rating: number
  title: string | null
  body: string
  author: string
  createdAt: string | null
  source: 'whop'
}

type Scope = { key: 'account_id' | 'product_id'; id: string }
type FetchResult =
  | { ok: true; reviews: NormalizedWhopReview[] }
  | { ok: false; reason: 'upstream' | 'timeout' | 'incomplete' }

function record(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null
}

function nonEmpty(value: unknown): string | null {
  return typeof value === 'string' ? value.trim() || null : null
}

function normalizeReview(item: Record<string, unknown>): NormalizedWhopReview | null {
  const id = nonEmpty(item.id)
  const rating = item.stars
  if (!id || typeof rating !== 'number' || !Number.isInteger(rating) || rating < 1 || rating > 5) {
    return null
  }

  const user = record(item.user)
  return {
    id,
    rating,
    title: nonEmpty(item.title),
    body: nonEmpty(item.description) ?? '',
    author: nonEmpty(user?.name) ?? nonEmpty(user?.username) ?? 'Whop Kunde',
    createdAt: nonEmpty(item.created_at),
    source: 'whop',
  }
}

export function getWhopApiConfig() {
  const apiKey = nonEmpty(process.env.WHOP_API_KEY)
  const account = nonEmpty(process.env.WHOP_ACCOUNT_ID)
  const store = nonEmpty(process.env.WHOP_STORE_ID)
  const product = nonEmpty(process.env.WHOP_PRODUCT_ID)
  let scope: Scope | null = null

  // Preserve the old store-wide preference when the store ID is a v1 account ID.
  // Never let a missing filter silently select the token owner's reviews.
  if (account) {
    if (account.startsWith('biz_')) scope = { key: 'account_id', id: account }
  } else if (store?.startsWith('biz_')) {
    scope = { key: 'account_id', id: store }
  } else if (product?.startsWith('prod_')) {
    scope = { key: 'product_id', id: product }
  }
  return { apiKey, scope }
}

/** Omit limit for a complete public summary. Never return a partial summary as a success. */
export async function fetchWhopReviews({
  apiKey, scope, limit, per, revalidate,
}: {
  apiKey: string
  scope: Scope
  limit?: number
  per: number
  revalidate: number
}): Promise<FetchResult> {
  const reviews = new Map<string, NormalizedWhopReview>()
  const cursors = new Set<string>()
  const signal = AbortSignal.timeout(WHOP_API_TIMEOUT_MS)
  let after: string | null = null
  let expectedTotal: number | null = null

  try {
    for (let page = 0; page < MAX_PAGES; page++) {
      const url = new URL(WHOP_REVIEWS_URL)
      url.searchParams.set(scope.key, scope.id)
      url.searchParams.set('first', String(per))
      if (after) url.searchParams.set('after', after)
      else if (limit === undefined) url.searchParams.set('include_total_count', 'true')

      const options: RequestInit & { next: { revalidate: number } } = {
        headers: { Authorization: `Bearer ${apiKey}`, Accept: 'application/json' },
        next: { revalidate },
        signal,
      }
      const response = await fetch(url, options)
      if (!response.ok) return { ok: false, reason: 'upstream' }

      const body = record(await response.json())
      const info = record(body?.page_info)
      if (!Array.isArray(body?.data) || !info || typeof info.has_next_page !== 'boolean') {
        return { ok: false, reason: 'incomplete' }
      }
      const total = info.total_count
      if (page === 0 && limit === undefined && info.total_count_capped === false &&
          typeof total === 'number' && Number.isSafeInteger(total) && total >= 0) {
        expectedTotal = total
      }

      for (const value of body.data) {
        const item = record(value)
        if (!item) return { ok: false, reason: 'incomplete' }
        if (item.status !== 'published') continue
        const review = normalizeReview(item)
        if (!review) return { ok: false, reason: 'incomplete' }
        if (!reviews.has(review.id)) reviews.set(review.id, review)
        if (limit !== undefined && reviews.size >= limit) {
          return { ok: true, reviews: [...reviews.values()] }
        }
      }

      if (!info.has_next_page) {
        if (expectedTotal !== null && reviews.size !== expectedTotal) {
          return { ok: false, reason: 'incomplete' }
        }
        return { ok: true, reviews: [...reviews.values()] }
      }
      after = nonEmpty(info.end_cursor)
      if (!after || cursors.has(after)) return { ok: false, reason: 'incomplete' }
      cursors.add(after)
    }
    return { ok: false, reason: 'incomplete' }
  } catch {
    return { ok: false, reason: signal.aborted ? 'timeout' : 'upstream' }
  }
}

export type WhopReviewSummary = { count: number; average: number }

export function averageRating(reviews: NormalizedWhopReview[]) {
  return reviews.length ? reviews.reduce((sum, review) => sum + review.rating, 0) / reviews.length : 0
}

export async function getWhopReviewSummary({ revalidate }: { revalidate: number }): Promise<WhopReviewSummary | null> {
  const { apiKey, scope } = getWhopApiConfig()
  if (!apiKey || !scope) return null
  const result = await fetchWhopReviews({ apiKey, scope, per: 50, revalidate })
  if (!result.ok) return null
  return { count: result.reviews.length, average: averageRating(result.reviews) }
}
