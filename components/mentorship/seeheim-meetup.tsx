import Image from 'next/image'
import { ArrowLeft, ArrowRight, Bed, Car, Clock, Coffee, ForkKnife, MapPin, Ticket } from '@/components/mentorship/icons'
import { MentorshipLink as Link } from './navigation-link'
import { SEEHEIM_MEETUP_DATE, SEEHEIM_MEETUP_PATH, SEEHEIM_MEETUP_TITLE } from '@/lib/seeheim-meetup.mjs'

function DateTile({ size = 'regular' }: { size?: 'regular' | 'large' }) {
  return (
    <span className="m-meetup-date" data-size={size} aria-hidden="true">
      <span className="m-meetup-date-month">Feb</span>
      <span className="m-meetup-date-day">27</span>
      <span className="m-meetup-date-weekday">Samstag</span>
    </span>
  )
}

const campusAlt = 'Illustration des Lufthansa Campus Seeheim mit gelben Fassaden und Blick auf die Umgebung'

export function SeeheimMeetupCard({ campusImageSrc }: { campusImageSrc?: string }) {
  return (
    <section className="m-meetup-banner" aria-labelledby="seeheim-banner-title" data-has-image={Boolean(campusImageSrc)}>
      <div className="m-meetup-banner-main">
        <DateTile />
        <div className="m-meetup-banner-copy">
          <p className="m-meetup-kicker">Community-Event · Vor Ort<span className="m-meetup-preview-pill">Admin-Vorschau</span></p>
          <h2 id="seeheim-banner-title">{SEEHEIM_MEETUP_TITLE}</h2>
          <p className="m-meetup-banner-meta"><time dateTime={SEEHEIM_MEETUP_DATE}>Sa., 27. Februar 2027</time> · Lufthansa Group Hotel &amp; Campus Seeheim</p>
          <Link className="m-primary-link m-meetup-cta" href={SEEHEIM_MEETUP_PATH}>
            Event ansehen <ArrowRight aria-hidden="true" />
          </Link>
        </div>
      </div>
      {campusImageSrc && (
        <div className="m-meetup-banner-art" aria-hidden="true">
          <Image src={campusImageSrc} width={1180} height={817} unoptimized alt="" />
        </div>
      )}
    </section>
  )
}

const schedule = [
  { time: '9:30', end: '10:00', title: 'Entspannt ankommen', text: 'Kaffee holen, Hallo sagen und in Ruhe ankommen.' },
  { time: '10:00', end: '12:30', title: 'Begrüßung & Kennenlernen', text: 'Ein kurzes Willkommen, eine lockere Kennenlernrunde und Zeit für Gespräche.' },
  { time: '12:30', end: '13:30', title: 'Gemeinsames Mittagsbuffet', text: 'Mittagessen im seeheim’s eat & meet.' },
  { time: '13:30', end: 'ca. 16:30', title: 'Austausch & gemeinsamer Abschluss', text: 'Bei Kaffee weiterquatschen, auf die Mentorship zurückblicken und den Tag gemeinsam ausklingen lassen.' },
  { time: 'Abends', end: 'optional', title: 'Abendessen', text: 'Wer möchte, bleibt zum Essen und bucht selbst. Nicht im Ticket enthalten.', optional: true },
]

export function SeeheimMeetupDetails({ campusImageSrc }: { campusImageSrc?: string }) {
  return (
    <div className="m-page m-meetup-detail">
      <nav aria-label="Zur Übersicht">
        <Link className="m-meetup-back" href="/mentorship"><ArrowLeft aria-hidden="true" />Zur Mentorship-Übersicht</Link>
      </nav>

      <header className="m-meetup-hero" data-has-image={Boolean(campusImageSrc)}>
        <div className="m-meetup-hero-copy">
          <div className="m-meetup-hero-top">
            <DateTile size="large" />
            <p className="m-meetup-kicker">Community-Event · Admin-Vorschau</p>
          </div>
          <h1 className="m-meetup-hero-title">{SEEHEIM_MEETUP_TITLE}</h1>
          <p className="m-meetup-hero-intro">In Seeheim feiern wir gemeinsam den Abschluss der Mentorship. Lerne die Menschen hinter den Namen persönlich kennen, tausche Erfahrungen aus und stoß mit uns auf die gemeinsame Zeit an.</p>
          <dl className="m-meetup-facts">
            <div><dt>Termin</dt><dd><time dateTime={SEEHEIM_MEETUP_DATE}>Samstag, 27. Februar 2027</time></dd></div>
            <div><dt>Zeit</dt><dd>9:30 bis ca. 16:30 Uhr</dd></div>
            <div><dt>Ort</dt><dd>Lufthansa Group Hotel &amp; Campus Seeheim</dd></div>
          </dl>
        </div>
        {campusImageSrc && (
          <figure className="m-meetup-campus">
            <Image src={campusImageSrc} width={1180} height={817} unoptimized preload alt={campusAlt} />
            <figcaption>Illustration aus dem Angebot von Lufthansa Seeheim</figcaption>
          </figure>
        )}
      </header>
      <p className="m-meetup-venue-note">Termin und Ort laut Hotelangebot. Buchung noch nicht bestätigt.</p>

      <div className="m-meetup-grid">
        <div className="m-meetup-main" aria-label="Eventdetails">
          <section aria-labelledby="seeheim-timetable">
            <div className="m-meetup-section-head">
              <h2 id="seeheim-timetable">Tagesablauf</h2>
              <p>Genug Luft für Gespräche und spontane Begegnungen.</p>
            </div>
            <ol className="m-meetup-timeline" role="list">
              {schedule.map(step => (
                <li key={step.title} data-optional={step.optional ?? false}>
                  <span className="m-meetup-time"><strong>{step.time}</strong>{step.end}</span>
                  <span className="m-meetup-dot" aria-hidden="true" />
                  <div><h3>{step.title}</h3><p>{step.text}</p></div>
                </li>
              ))}
            </ol>
          </section>

          <section aria-labelledby="seeheim-included">
            <div className="m-meetup-section-head">
              <h2 id="seeheim-included">Für den Tag eingeplant</h2>
              <p>Laut Hotelangebot.</p>
            </div>
            <ul className="m-meetup-included" role="list">
              <li><ForkKnife aria-hidden="true" /><span><strong>Mittagsbuffet</strong>inklusive alkoholfreier Getränke</span></li>
              <li><Coffee aria-hidden="true" /><span><strong>Kaffeestationen</strong>Kaffee, Tee und Snacks den ganzen Tag</span></li>
              <li><Car aria-hidden="true" /><span><strong>Parken oder Airport-Shuttle</strong>mit Reservierung</span></li>
            </ul>
            <div className="m-meetup-extra">
              <Bed aria-hidden="true" />
              <p><strong>Übernachtung und Abendessen</strong>Abendessen und Übernachtung buchst und bezahlst du separat. Wenn du übernachten möchtest, buchst du dein Zimmer direkt beim Hotel.</p>
            </div>
          </section>
        </div>

        <aside className="m-meetup-side">
          <section className="m-meetup-ticket" aria-labelledby="seeheim-ticket-title">
            <div className="m-meetup-ticket-head">
              <span className="m-meetup-ticket-icon"><Ticket aria-hidden="true" /></span>
              <div>
                <h2 id="seeheim-ticket-title">Dein Ticket</h2>
                <p>Einmalig · kein Abo</p>
              </div>
            </div>
            <dl className="m-meetup-ticket-rows">
              <div><dt>Preis</dt><dd>Folgt</dd></div>
              <div><dt>Plätze</dt><dd>Begrenzt</dd></div>
              <div><dt>Enthalten</dt><dd>Programm, Buffet, Kaffee</dd></div>
            </dl>
            <button type="button" className="m-meetup-buy" disabled aria-describedby="seeheim-ticket-state">
              Ticket buchen
            </button>
            <p className="m-meetup-ticket-state" id="seeheim-ticket-state">
              <Clock aria-hidden="true" />Preis und verfügbare Plätze stehen noch nicht fest. In dieser Vorschau ist keine Buchung möglich.
            </p>
          </section>

          <section className="m-meetup-place" aria-labelledby="seeheim-place-title">
            <div className="m-meetup-place-body">
              <MapPin aria-hidden="true" />
              <div>
                <h2 id="seeheim-place-title">Lufthansa Group Hotel &amp; Campus Seeheim</h2>
                <p>Lufthansaring 1, 64342 Seeheim-Jugenheim</p>
              </div>
            </div>
          </section>
        </aside>
      </div>
    </div>
  )
}
