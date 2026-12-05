'use client'

// Ticket-Spalte der Seeheim-Eventseite. Der Kauf läuft über einen eigenen Stripe-Checkout
// (Einmalzahlung). „Gebucht“ zeigt die Seite erst, wenn der Webhook die Zahlung bestätigt hat.

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { GlassActionButton } from '@/components/liquid-glass/glass-action-button'
import { ArrowRight, CheckCircle, Clock, Ticket } from '@/components/mentorship/icons'
import { seatsLabel } from '@/lib/seeheim-meetup.mjs'

export type SeeheimTicketView = {
  kind: 'booked' | 'confirming' | 'closed' | 'soldOut' | 'open'
  seatsLeft: number | null
  priceLabel: string
  terms: string | null
  salesEndLabel: string
  cancelled: boolean
}

async function openCheckout() {
  const response = await fetch('/api/events/seeheim/checkout', { method: 'POST' })
  const body = await response.json().catch(() => ({})) as { url?: string; error?: string }
  if (!response.ok || !body.url) throw new Error(body.error ?? 'Der Checkout konnte nicht gestartet werden.')
  window.location.assign(body.url)
  // Stay pending while the browser leaves for Stripe.
  await new Promise(() => {})
}

export function SeeheimTicketPanel({ view }: { view: SeeheimTicketView }) {
  const router = useRouter()
  const [error, setError] = useState<string | null>(null)
  const [checks, setChecks] = useState(0)

  // After Stripe the webhook usually lands within seconds: look again a few times.
  useEffect(() => {
    if (view.kind !== 'confirming' || checks >= 10) return
    const timer = window.setTimeout(() => { setChecks(count => count + 1); router.refresh() }, 2500)
    return () => window.clearTimeout(timer)
  }, [view.kind, checks, router])

  const seats = seatsLabel(view.seatsLeft)

  return (
    <section className="m-meetup-ticket" aria-labelledby="seeheim-ticket-title" data-state={view.kind}>
      <div className="m-meetup-ticket-head">
        <span className="m-meetup-ticket-icon">{view.kind === 'booked' ? <CheckCircle aria-hidden="true" /> : <Ticket aria-hidden="true" />}</span>
        <div>
          <h2 id="seeheim-ticket-title">{view.kind === 'booked' ? 'Du bist dabei' : 'Dein Ticket'}</h2>
          <p>{view.kind === 'booked' ? 'Dein Platz ist reserviert' : 'Einmalig · kein Abo'}</p>
        </div>
      </div>

      <dl className="m-meetup-ticket-rows">
        <div><dt>Preis</dt><dd>{view.priceLabel}</dd></div>
        {seats && view.kind !== 'booked' ? <div><dt>Plätze</dt><dd>{seats}</dd></div> : null}
        <div><dt>Enthalten</dt><dd>Programm, Buffet, Kaffee</dd></div>
      </dl>

      {view.kind === 'open' ? <>
        <GlassActionButton material="tinted" size="lg" className="m-glass-primary m-meetup-buy-glass"
          icon={<ArrowRight aria-hidden="true" />} pendingLabel="Checkout öffnet …" errorLabel="Nochmal versuchen"
          onAction={() => { setError(null); return openCheckout() }}
          onActionError={reason => setError(reason instanceof Error ? reason.message : 'Der Checkout konnte nicht gestartet werden.')}>
          Ticket kaufen
        </GlassActionButton>
        {error ? <p className="m-meetup-ticket-error" role="alert">{error}</p> : null}
        {view.cancelled && !error ? <p className="m-meetup-ticket-state">Checkout abgebrochen. Es wurde nichts berechnet.</p> : null}
        <p className="m-meetup-ticket-state"><Clock aria-hidden="true" />Bezahlung über Stripe, Rechnung per E-Mail. Verkauf bis {view.salesEndLabel}.</p>
      </> : null}

      {view.kind === 'confirming' ? <p className="m-meetup-ticket-state" role="status" aria-live="polite">
        <Clock aria-hidden="true" />{checks >= 10 ? 'Die Bestätigung dauert länger als üblich. Du bekommst sie auch per E-Mail. Lade die Seite später neu.' : 'Zahlung erhalten, wir bestätigen deinen Platz …'}
      </p> : null}

      {view.kind === 'booked' ? <p className="m-meetup-ticket-state" role="status">
        Wir sehen uns am 27. Februar in Seeheim. Die Rechnung hast du per E-Mail bekommen.
      </p> : null}

      {view.kind === 'soldOut' ? <p className="m-meetup-ticket-state">Alle Plätze sind vergeben.</p> : null}
      {view.kind === 'closed' ? <p className="m-meetup-ticket-state"><Clock aria-hidden="true" />Der Ticketverkauf ist gerade nicht geöffnet.</p> : null}

      {view.terms ? <p className="m-meetup-ticket-terms">{view.terms}</p> : null}
    </section>
  )
}
