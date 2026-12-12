import { Trailer } from '@/components/landing-v3/client/trailer'
import { LessonPreviewLink } from '@/components/landing-v3/client/lesson-preview'
import { ASSURE, CTA_LABEL, checkoutHref, ctaSource } from '@/components/landing-v3/content'

export function Hero() {
  return (
    <section className="hero" aria-labelledby="hero-title">
      <div className="wrap hero-grid">
        <div>
          <p className="kicker rise">PAT Mentorship 2026</p>
          <h1 id="hero-title">
            <span className="dim rise">ICT verstehen.</span>
            <span className="dim rise">Auf Deutsch.</span>
            <span className="rise">Schritt für Schritt.</span>
          </h1>
          <p className="sub rise">
            Ich zeige dir am Chart, wie du Liquidität und Marktstruktur erkennst. Dienstags und donnerstags um 19 Uhr
            analysieren wir den Markt gemeinsam.
          </p>
          <div className="cta rise">
            <p className="assure">
              <strong>{ASSURE.title}</strong>
              <span>{ASSURE.detail}</span>
            </p>
            <a className="btn btn-accent" href={checkoutHref('hero')} data-cta={ctaSource('hero')}>
              {CTA_LABEL} <span className="arr" aria-hidden="true">→</span>
            </a>
            <LessonPreviewLink className="lesson-link" example>
              <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <rect x="2.5" y="4.5" width="19" height="15" rx="2.5" />
                <path d="m6 15 4-5 3 3 5-5" />
              </svg>
              Beispiel aus Lektion 1
            </LessonPreviewLink>
          </div>
        </div>
        <Trailer />
      </div>
    </section>
  )
}
