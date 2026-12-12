import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { auth } from '@clerk/nextjs/server'
import { landingSans, landingSerif } from '@/components/landing-v3/fonts'
import { CheckoutStartForm } from '@/components/checkout/checkout-start-form'
import { hasRunningMembership, resolveSignedInEmail } from '@/lib/checkout-access'
import { isGuestCheckoutEnabled, legacyEntryPath } from '@/lib/checkout-mode'
import { sanitizeSource } from '@/lib/checkout-guest.mjs'
import { CHECKOUT_PAYMENT_METHODS, CHECKOUT_TERMS_VERSION, EARLY_START_CONSENT_TEXT, MENTORSHIP_OFFER, PROVIDER } from '@/lib/legal-texts'
import './booking.css'

// Kurzer Schritt vor Stripe (Gast-Checkout, Schalter CHECKOUT_GUEST_ENABLED): Preis, Laufzeit,
// Kündigung, Zahlungsarten (§ 312j Abs. 1 BGB), Links zu AGB und Widerrufsbelehrung und die nicht
// vorausgewählte Zustimmung zum sofortigen Beginn. Öffentlich, ohne Konto.
// ANWALTLICH PRÜFEN: Wortlaut dieser Seite.

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Mentorship buchen',
  description: `${MENTORSHIP_OFFER.product} buchen: ${MENTORSHIP_OFFER.price}, monatlich kündbar.`,
  alternates: { canonical: '/checkout' },
  robots: { index: false, follow: true },
}

type PageProps = {
  searchParams?: Promise<Record<string, string | string[] | undefined>>
}

function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value
}

const CONSENT_ERROR =
  'Bitte setze das Häkchen zum sofortigen Beginn. Ohne diese Zustimmung können wir die Buchung nicht starten.'

const FORM_ERRORS: Record<string, string> = {
  stripe: `Die Zahlung konnte gerade nicht gestartet werden. Bitte versuche es noch einmal. Klappt es wieder nicht, schreib an ${PROVIDER.email}.`,
  'zu-viele': 'Zu viele Versuche in kurzer Zeit. Bitte warte ein paar Minuten und versuche es dann erneut.',
  fassung: 'Die Vertragsinformationen wurden aktualisiert. Bitte lies die aktuelle Fassung und bestätige sie erneut.',
  sitzung: 'Die Anfrage kam nicht von dieser Seite. Bitte lade die Seite neu und versuche es erneut.',
}

const PRICE_AMOUNT = `${new Intl.NumberFormat('de-DE').format(MENTORSHIP_OFFER.priceCents / 100)} €`

export default async function CheckoutPage({ searchParams }: PageProps) {
  const [{ userId, sessionClaims }, params] = await Promise.all([auth(), searchParams ?? Promise.resolve({})])

  if (!isGuestCheckoutEnabled()) redirect(legacyEntryPath(Boolean(userId)))

  // Angemeldete Mitglieder (auch mit offener Zahlung) kommen nie zu Stripe.
  if (userId) {
    const email = await resolveSignedInEmail(sessionClaims)
    if (await hasRunningMembership(userId, email)) redirect('/dashboard')
  }

  const values = params as Record<string, string | string[] | undefined>
  const src = sanitizeSource(first(values.src))
  const canceled = first(values.abgebrochen) === '1'
  const error = first(values.fehler)
  const consentError = error === 'zustimmung' ? CONSENT_ERROR : null
  const formError = error && error !== 'zustimmung' ? FORM_ERRORS[error] ?? FORM_ERRORS.stripe : null

  const facts = [
    { label: 'Leistung', value: `${MENTORSHIP_OFFER.service}.` },
    { label: 'Laufzeit', value: MENTORSHIP_OFFER.term },
    { label: 'Kündigung', value: MENTORSHIP_OFFER.cancellation },
    { label: 'Zugang', value: MENTORSHIP_OFFER.access },
    { label: 'Zahlungsarten', value: CHECKOUT_PAYMENT_METHODS.join(', ') },
  ]

  return (
    <div className={`pat-booking ${landingSans.variable} ${landingSerif.variable}`}>
      <div className="booking-inner">
        {canceled ? (
          <div role="status" className="booking-status">
            <p className="font-semibold">Zahlung abgebrochen</p>
            <p className="mt-1">
              Es wurde nichts gebucht und nichts berechnet. Du kannst es jederzeit erneut versuchen.
            </p>
          </div>
        ) : null}
        {formError ? (
          <p role="alert" className="mb-6 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
            {formError}
          </p>
        ) : null}

        <header className="booking-header">
          <div>
            <p className="booking-label">Buchung</p>
            <h1>{MENTORSHIP_OFFER.product}</h1>
          </div>
          <div className="booking-price">
            <p><strong>{PRICE_AMOUNT}</strong> pro Monat</p>
            <p>inkl. MwSt., unbefristet, monatlich kündbar</p>
          </div>
        </header>

        <div className="booking-columns">
          <section aria-labelledby="membership-title">
            <h2 id="membership-title">Deine Mitgliedschaft</h2>
            <p className="booking-info">
              {userId
                ? 'Prüfe die Konditionen und bezahle im nächsten Schritt sicher über Stripe. Die Buchung gehört zu dem Konto, mit dem du gerade angemeldet bist.'
                : 'Prüfe die Konditionen und bezahle im nächsten Schritt sicher über Stripe. Dein Konto legen wir nach der Zahlung automatisch mit deiner E-Mail-Adresse an. Gibt es dazu schon ein Konto, ordnen wir die Buchung diesem Konto zu.'}
            </p>
            <dl>
              {facts.map((fact) => (
                <div key={fact.label}>
                  <dt>{fact.label}</dt>
                  <dd>{fact.value}</dd>
                </div>
              ))}
            </dl>
          </section>

          <section className="booking-confirm" aria-labelledby="confirmation-title">
            <h2 id="confirmation-title">Sofortiger Beginn</h2>
            <div className="mt-4">
              <CheckoutStartForm src={src} priceAmount={PRICE_AMOUNT} consentText={EARLY_START_CONSENT_TEXT} termsVersion={CHECKOUT_TERMS_VERSION} consentError={consentError} />
            </div>

            {userId ? null : (
              <p className="booking-login">
                Schon Mitglied?{' '}
                <Link
                  href="/sign-in?redirect_url=%2Fdashboard"
                  prefetch={false}
                  className="font-medium"
                >
                  Anmelden
                </Link>
              </p>
            )}
          </section>
        </div>
      </div>
    </div>
  )
}
