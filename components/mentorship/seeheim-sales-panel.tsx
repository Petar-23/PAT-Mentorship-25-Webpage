// Nur für Admins: Verkaufsstand des Seeheim-Tickets, direkt aus der Datenbank.
import type { getSeeheimSalesOverview } from '@/lib/seeheim-tickets'

type Overview = Awaited<ReturnType<typeof getSeeheimSalesOverview>>

const money = new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' })
const day = new Intl.DateTimeFormat('de-DE', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Berlin' })

export function SeeheimSalesPanel({ overview }: { overview: Overview }) {
  const ticketsLeft = Math.max(0, overview.guestCapacity - overview.sold - overview.pending)
  return (
    <section className="m-meetup-sales" aria-labelledby="seeheim-sales-title">
      <div className="m-meetup-sales-head">
        <h2 id="seeheim-sales-title">Verkäufe</h2>
        <span>Nur für Admins</span>
      </div>
      <dl className="m-meetup-sales-stats">
        <div><dt>Verkauft</dt><dd>{overview.sold}</dd></div>
        <div><dt>Umsatz brutto</dt><dd>{money.format(overview.revenueCents / 100)}</dd></div>
        <div><dt>Im Checkout</dt><dd>{overview.pending}</dd></div>
      </dl>
      <p className="m-meetup-sales-note" data-alert={ticketsLeft === 0}>
        {overview.hotelBooked} Personen beim Hotel, davon {overview.hosts} Gastgeber.{' '}
        {ticketsLeft === 0 ? 'Derzeit keine freien Gästetickets.' : `Noch ${ticketsLeft} freie Gästetickets.`}
      </p>
      {overview.buyers.length ? <ol className="m-meetup-sales-list" role="list">
        {overview.buyers.map(buyer => <li key={buyer.id}>
          <span>{buyer.email}</span>
          {buyer.paidAt ? <time dateTime={buyer.paidAt}>{day.format(new Date(buyer.paidAt))}</time> : null}
        </li>)}
      </ol> : <p className="m-meetup-sales-empty">Noch keine Verkäufe.</p>}
      <p className="m-meetup-sales-meta">
        {'error' in overview.price
          ? `Stripe-Preis nicht erreichbar: ${overview.price.error}`
          : `Stripe-Preis ${overview.price.id} · ${overview.price.livemode ? 'Live' : 'Testmodus'}`}
        {overview.refunded ? ` · ${overview.refunded} erstattet` : ''}
      </p>
    </section>
  )
}
