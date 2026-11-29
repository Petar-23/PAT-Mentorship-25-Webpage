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
          <p className="m-meetup-muted">Gemeinsam den Abschluss feiern und sich persönlich kennenlernen.</p>
        </div>
      </div>
      <Link className="m-primary-link m-meetup-action" href={SEEHEIM_MEETUP_PATH}>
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
        <p className="m-page-intro">In Seeheim feiern wir gemeinsam den Abschluss der Mentorship. Lerne die Menschen hinter den Namen persönlich kennen, tausche Erfahrungen aus und stoß mit uns auf die gemeinsame Zeit an.</p>
        <dl className="m-meetup-facts">
          <div><dt>Termin</dt><dd>Noch offen</dd></div>
          <div><dt>Ort</dt><dd>Seeheim · genauer Veranstaltungsort folgt</dd></div>
        </dl>
      </header>
      <div className="m-meetup-grid">
        <div className="m-meetup-program" aria-label="Eventdetails">
          <section aria-labelledby="seeheim-timetable">
            <h2 id="seeheim-timetable">Tagesablauf</h2>
            <p>Vorläufige Uhrzeiten. Es bleibt genug Zeit zum Kennenlernen und für Gespräche.</p>
            <ol className="m-meetup-steps" role="list">
              <li><span>9:30–10:00</span><div><strong>Entspannt ankommen</strong><p>Hallo sagen und sich in Ruhe kennenlernen.</p></div></li>
              <li><span>10:00–12:30</span><div><strong>Vormittag zusammen</strong><p>Kurz begrüßen, gemeinsam den Abschluss feiern und ins Gespräch kommen.</p></div></li>
              <li><span>12:30–13:30</span><div><strong>Mittagessen</strong></div></li>
              <li><span>13:30–ca. 16:30</span><div><strong>Nachmittag zusammen</strong><p>Zeit für offenen Austausch und einen gemeinsamen Ausklang.</p></div></li>
              <li><span>Abends · optional</span><div><strong>Abendessen</strong><p>Wer möchte, bleibt zum Essen und bucht selbst. Nicht im Ticket enthalten.</p></div></li>
            </ol>
          </section>
          <section><h2>Im Ticket enthalten</h2><p>Die Leistungen für den Tag bestätigen wir noch. Abendessen und Übernachtung sind nicht im Ticket enthalten.</p></section>
          <section><h2>Übernachtung</h2><p>Wenn du übernachten möchtest, buchst du dein Zimmer separat und auf eigene Rechnung.</p></section>
        </div>
        <section className="m-meetup-ticket" aria-labelledby="seeheim-ticket-title">
          <p className="m-eyebrow">Einmaliges Ticket · Kein Abo</p>
          <h2 id="seeheim-ticket-title">Dein Ticket</h2>
          <p className="m-meetup-muted" id="seeheim-ticket-state">
            Preis und verfügbare Plätze stehen noch nicht fest. In dieser Vorschau ist keine Buchung möglich.
          </p>
          <button type="button" className="m-primary-link m-meetup-action m-meetup-disabled" disabled aria-describedby="seeheim-ticket-state">
            Ticket buchen
          </button>
        </section>
      </div>
    </div>
  )
}
