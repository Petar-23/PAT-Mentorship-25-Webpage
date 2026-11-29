import { ArrowRight, CalendarDots } from '@/components/mentorship/icons'
import { MentorshipLink as Link } from './navigation-link'
import { SEEHEIM_MEETUP_PATH, SEEHEIM_MEETUP_TITLE } from '@/lib/seeheim-meetup.mjs'

export function SeeheimMeetupCard() {
  return (
    <section className="m-meetup-banner" aria-labelledby="seeheim-banner-title">
      <div className="m-meetup-banner-main">
        <span className="m-meetup-icon"><CalendarDots aria-hidden="true" /></span>
        <div>
          <p className="m-eyebrow">Vor Ort · Admin-Vorschau</p>
          <h2 id="seeheim-banner-title">{SEEHEIM_MEETUP_TITLE}</h2>
          <p className="m-meetup-muted">Persönlich treffen und mit anderen Mentees austauschen.</p>
        </div>
      </div>
      <Link className="m-primary-link" href={SEEHEIM_MEETUP_PATH}>
        Event ansehen <ArrowRight aria-hidden="true" />
      </Link>
    </section>
  )
}

export function SeeheimMeetupDetails() {
  return (
    <div className="m-page m-meetup-detail">
      <nav aria-label="Zur Übersicht">
        <Link className="m-text-link" href="/mentorship">Zur Mentorship-Übersicht</Link>
      </nav>
      <header className="m-meetup-hero">
        <p className="m-eyebrow">Community-Event · Admin-Vorschau</p>
        <h1 className="m-page-title">{SEEHEIM_MEETUP_TITLE}</h1>
        <p className="m-page-intro">Ein Treffen vor Ort für Mentees. Hier findest du später den Ablauf und alles zur Buchung.</p>
        <dl className="m-meetup-facts">
          <div><dt>Termin</dt><dd>Noch offen</dd></div>
          <div><dt>Ort</dt><dd>Seeheim · genauer Veranstaltungsort folgt</dd></div>
        </dl>
      </header>
      <div className="m-meetup-grid">
        <div className="m-meetup-program" aria-label="Eventdetails">
          <section><h2>Ablauf</h2><p>Das Programm und die Uhrzeiten folgen.</p></section>
          <section><h2>Im Ticket enthalten</h2><p>Welche Leistungen im Ticket enthalten sind, steht noch nicht fest.</p></section>
          <section><h2>Übernachtung</h2><p>Ob und wie du ein Hotelzimmer separat buchen kannst, klären wir mit dem Veranstaltungsort.</p></section>
        </div>
        <section className="m-meetup-ticket" aria-labelledby="seeheim-ticket-title">
          <p className="m-eyebrow">Einmaliges Ticket · Kein Abo</p>
          <h2 id="seeheim-ticket-title">Dein Ticket</h2>
          <p className="m-meetup-muted" id="seeheim-ticket-state">
            Preis und verfügbare Plätze stehen noch nicht fest. In dieser Vorschau ist keine Buchung möglich.
          </p>
          <button type="button" className="m-primary-link m-meetup-disabled" disabled aria-describedby="seeheim-ticket-state">
            Ticket buchen
          </button>
        </section>
      </div>
    </div>
  )
}
