import { QUOTES, WHOP_URL } from '@/components/landing-v3/content'
import { ReviewRating, reviewLabel } from './review-rating'
import type { LandingReviews } from '@/components/landing-v3/types'

export function Stimmen({ reviews }: { reviews: LandingReviews }) {
  return (
    <section className="sec band" id="stimmen" aria-labelledby="stimmen-title">
      <div className="wrap">
        <h2 id="stimmen-title">
          <span className="dim">Über 130 Mentees seit 2024.</span>
          <span>Das sagen sie.</span>
        </h2>
        <div className="sa-sheet">
          <div className="sa-score">
            {reviews.count ? <ReviewRating reviews={reviews} /> : null}
            <p className="sa-count">
              <a className="lnk" href={WHOP_URL} target="_blank" rel="noopener">
                {reviewLabel(reviews)}<span className="sa-sr"> (öffnet in neuem Tab)</span>
              </a>
              {reviews.asOf ? <span>Stand {reviews.asOf}</span> : null}
            </p>
          </div>
          <figure className="sa-main">
            <blockquote>
              „Er übersetzt nicht nur ICTs Lehren aus dem Englischen ins Deutsche, sondern er erklärt sie uns so{' '}lange, bis jeder es
              verstanden hat.“
            </blockquote>
            <figcaption className="sa-who">
              <b>Tino S.</b>Future Trader
            </figcaption>
          </figure>
          {QUOTES.map((quote) => (
            <figure className={quote.hideOnTablet ? 'sa-q sa-x' : 'sa-q'} key={quote.name}>
              <blockquote>„{quote.text}“</blockquote>
              <figcaption className="sa-who">
                <b>{quote.name}</b>
                {quote.role}
              </figcaption>
            </figure>
          ))}
        </div>
        <p className="sa-fine">Erfahrungen einzelner Mentees. Ergebnisse sind individuell und nicht garantiert.</p>
      </div>
    </section>
  )
}
