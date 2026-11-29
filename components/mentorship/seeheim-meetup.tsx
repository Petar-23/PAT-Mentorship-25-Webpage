import Image from 'next/image'
import { ArrowRight, CalendarDots } from '@/components/mentorship/icons'
import { MentorshipLink as Link } from './navigation-link'
import { SEEHEIM_MEETUP_DATE, SEEHEIM_MEETUP_PATH, SEEHEIM_MEETUP_TITLE } from '@/lib/seeheim-meetup.mjs'

export function SeeheimMeetupCard() {
  return (
    <section className="m-meetup-banner" aria-labelledby="seeheim-banner-title">
      <div className="m-meetup-banner-main">
        <span className="m-meetup-icon"><CalendarDots aria-hidden="true" /></span>
        <div>
          <p className="m-eyebrow">Vor Ort · Admin-Vorschau</p>
          <h2 id="seeheim-banner-title">{SEEHEIM_MEETUP_TITLE}</h2>
          <p className="m-meetup-muted"><time dateTime={SEEHEIM_MEETUP_DATE}>Sa., 27. Februar 2027</time> · Lufthansa Group Hotel &amp; Campus Seeheim</p>
        </div>
      </div>
      <Link className="m-primary-link m-meetup-action" href={SEEHEIM_MEETUP_PATH}>
        Event ansehen <ArrowRight aria-hidden="true" />
      </Link>
    </section>
  )
}

export function SeeheimMeetupDetails({ campusImageSrc }: { campusImageSrc?: string }) {
  return (
    <div className="m-page m-meetup-detail">
      <nav aria-label="Zur Übersicht">
        <Link className="m-text-link" href="/mentorship">Zur Mentorship-Übersicht</Link>
      </nav>
      <header className="m-meetup-hero">
        <div className="m-meetup-hero-copy">
          <p className="m-eyebrow">Community-Event · Admin-Vorschau</p>
          <h1 className="m-page-title">{SEEHEIM_MEETUP_TITLE}</h1>
          <p className="m-page-intro">In Seeheim feiern wir gemeinsam den Abschluss der Mentorship. Lerne die Menschen hinter den Namen persönlich kennen, tausche Erfahrungen aus und stoß mit uns auf die gemeinsame Zeit an.</p>
          <dl className="m-meetup-facts">
            <div><dt>Termin</dt><dd><time dateTime={SEEHEIM_MEETUP_DATE}>Samstag, 27. Februar 2027</time></dd></div>
            <div><dt>Ort</dt><dd>Lufthansa Group Hotel &amp; Campus Seeheim<br /><span className="m-meetup-muted">Lufthansaring 1, 64342 Seeheim-Jugenheim</span></dd></div>
          </dl>
          <p className="m-meetup-muted m-meetup-venue-note">Termin und Ort laut Hotelangebot. Buchung noch nicht bestätigt.</p>
        </div>
        {campusImageSrc && (
          <figure className="m-meetup-campus">
            <Image src={campusImageSrc} width={1180} height={817} unoptimized preload alt="Illustration des Lufthansa Campus Seeheim mit gelben Fassaden und Blick auf die Umgebung" />
            <figcaption>Illustration aus dem Angebot von Lufthansa Seeheim</figcaption>
          </figure>
        )}
      </header>
      <div className="m-meetup-grid">
        <div className="m-meetup-program" aria-label="Eventdetails">
          <section aria-labelledby="seeheim-timetable">
            <h2 id="seeheim-timetable">Tagesablauf</h2>
            <p>Geplanter Ablauf mit genug Zeit für Gespräche und spontane Begegnungen.</p>
            <ol className="m-meetup-steps" role="list">
              <li><span>9:30–10:00</span><div><strong>Entspannt ankommen</strong><p>Kaffee holen, Hallo sagen und in Ruhe ankommen.</p></div></li>
              <li><span>10:00–12:30</span><div><strong>Begrüßung &amp; Kennenlernen</strong><p>Ein kurzes Willkommen, eine lockere Kennenlernrunde und Zeit für Gespräche.</p></div></li>
              <li><span>12:30–13:30</span><div><strong>Gemeinsames Mittagsbuffet</strong><p>Mittagessen im seeheim’s eat &amp; meet.</p></div></li>
              <li><span>13:30–ca. 16:30</span><div><strong>Austausch &amp; gemeinsamer Abschluss</strong><p>Bei Kaffee weiterquatschen, auf die Mentorship zurückblicken und den Tag gemeinsam ausklingen lassen.</p></div></li>
              <li><span>Abends · optional</span><div><strong>Abendessen</strong><p>Wer möchte, bleibt zum Essen und bucht selbst. Nicht im Ticket enthalten.</p></div></li>
            </ol>
          </section>
          <section><h2>Für den Tag eingeplant</h2><p>Laut Hotelangebot: Mittagsbuffet inklusive alkoholfreier Getränke sowie Kaffee, Tee und Snacks an den Kaffeestationen. Parken oder Airport-Shuttle mit Reservierung ist ebenfalls vorgesehen.</p><p>Abendessen und Übernachtung buchst und bezahlst du separat.</p></section>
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
