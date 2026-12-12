import { formatRating } from '@/components/landing-v3/content'
import type { LandingReviews } from '@/components/landing-v3/types'

const STAR = 'M10 .5L12.29 6.84L19.04 7.06L13.71 11.21L15.58 17.69L10 13.9L4.42 17.69L6.29 11.21L.96 7.06L7.71 6.84Z'

export function reviewLabel({ count }: LandingReviews) {
  if (!count) return 'Bewertungen auf Whop'
  return count === 1 ? '1 Bewertung auf Whop' : `${count >= 200 ? '200+' : count} Bewertungen auf Whop`
}

/** Zahl und Sterne werden serverseitig auf dieselbe Nachkommastelle gerundet. */
export function ReviewRating({ reviews, compact = false }: { reviews: LandingReviews; compact?: boolean }) {
  if (!reviews.count) return <>Whop</>
  const average = Math.round(reviews.average * 10) / 10
  const label = formatRating(average)
  const full = Math.floor(average)
  const offset = Math.round((average - full) * 100)
  const gradient = compact ? 'proof-partial-star' : 'score-partial-star'
  const NumberTag = compact ? 'span' : 'p'
  return <>
    <NumberTag className={compact ? undefined : 'sa-num'}>
      <span aria-hidden="true">{label}</span>
      <span className="sa-sr">Bewertung {label} von 5 Sternen</span>
    </NumberTag>
    <svg className={compact ? 'stars' : 'sa-stars'} viewBox="0 0 108 20" aria-hidden="true">
      {offset > 0 ? <defs>
        <linearGradient id={gradient}>
          <stop offset={`${offset}%`} stopColor="currentColor" />
          <stop offset={`${offset}%`} stopColor="currentColor" stopOpacity="0" />
        </linearGradient>
      </defs> : null}
      {[0, 1, 2, 3, 4].map(i => (
        <path key={i} d={STAR} transform={`translate(${i * 22} 0)`}
          fill={i < full ? 'currentColor' : i === full && offset > 0 ? `url(#${gradient})` : 'none'} />
      ))}
    </svg>
  </>
}
