import Image from 'next/image'
import { ArrowLeft, ArrowRight, Bed, Car, Clock, Coffee, ForkKnife, MapPin, Ticket } from '@/components/mentorship/icons'
import { MentorshipLink as Link } from './navigation-link'
import { SEEHEIM_MEETUP_DATE, SEEHEIM_MEETUP_PATH, SEEHEIM_MEETUP_TITLE } from '@/lib/seeheim-meetup.mjs'

const cream = '#ECE4D8'
const red = '#DE7461'

/**
 * Elevation drawing of a campus in the PAT Dark Architekt style used by the module covers:
 * cream line work on ink, one red hatched block for the meeting room, faint candles in the sky.
 */
function CampusDrawing({ className }: { className?: string }) {
  const ground = 300
  const windows = (x: number, y: number, cols: number, rows: number, w = 14, h = 18, gx = 8, gy = 10) =>
    Array.from({ length: cols * rows }, (_, i) => {
      const c = i % cols, r = Math.floor(i / cols)
      return <rect key={`${x}-${y}-${i}`} x={x + c * (w + gx)} y={y + r * (h + gy)} width={w} height={h} />
    })
  const hatch = Array.from({ length: 22 }, (_, i) => <line key={i} x1={252 + i * 7} y1={ground} x2={252 + i * 7 + 58} y2={ground - 58} />)
  const candles = [[60, 70, 18, 1], [80, 58, 22, 0], [100, 64, 16, 1], [120, 48, 24, 1], [140, 56, 14, 0], [160, 42, 20, 1], [470, 66, 16, 0], [490, 52, 22, 1], [510, 46, 18, 1], [530, 34, 20, 1], [550, 40, 14, 0]]
  return (
    <svg className={className} viewBox="0 0 600 340" fill="none" aria-hidden="true" focusable="false" preserveAspectRatio="xMidYMax slice">
      <g stroke={cream} strokeWidth={1} opacity={.12}>
        {Array.from({ length: 15 }, (_, i) => <line key={`v${i}`} x1={i * 40 + 20} y1={0} x2={i * 40 + 20} y2={340} />)}
        {Array.from({ length: 9 }, (_, i) => <line key={`h${i}`} x1={0} y1={i * 40 + 20} x2={600} y2={i * 40 + 20} />)}
      </g>
      <g stroke={cream} strokeWidth={1.2} opacity={.22}>
        {candles.map(([x, y, h, up]) => <g key={x}>
          <line x1={x} y1={y - 8} x2={x} y2={y + h + 8} />
          <rect x={x - 4} y={y} width={8} height={h} fill={up ? 'none' : cream} />
        </g>)}
      </g>
      <g stroke={cream} strokeWidth={1.4} strokeLinejoin="round">
        <path d={`M40 ${ground}H560`} strokeWidth={1.8} />
        {/* Main hall with its long window band */}
        <path d={`M70 ${ground}V170H250V${ground}`} />
        <path d="M62 170H258" />
        <g opacity={.7}>{windows(84, 186, 7, 4)}</g>
        {/* Tower */}
        <path d={`M410 ${ground}V110H490V${ground}`} />
        <path d="M402 110H498M418 96H482V110" />
        <g opacity={.7}>{windows(424, 124, 3, 6, 12, 16, 9, 12)}</g>
        {/* Conference wing */}
        <path d={`M250 ${ground}V200H410`} />
        <path d="M244 200H416" />
        <g opacity={.7}>{windows(330, 216, 3, 2, 14, 18, 10, 12)}</g>
        {/* Trees */}
        <g opacity={.55}>
          <circle cx={520} cy={262} r={18} /><path d={`M520 280V${ground}`} />
          <circle cx={540} cy={272} r={12} /><path d={`M540 284V${ground}`} />
          <circle cx={46} cy={270} r={14} /><path d={`M46 284V${ground}`} />
        </g>
        {/* Dimension line */}
        <g opacity={.45} strokeWidth={1}>
          <path d="M70 322H490M70 316V328M490 316V328" />
        </g>
      </g>
      {/* The room where we meet */}
      <g>
        <clipPath id="seeheim-room"><rect x={258} y={ground - 58} width={64} height={58} /></clipPath>
        <g clipPath="url(#seeheim-room)" stroke={red} strokeWidth={1} opacity={.85}>{hatch}</g>
        <rect x={258} y={ground - 58} width={64} height={58} stroke={red} strokeWidth={1.6} />
      </g>
    </svg>
  )
}

function DateTile({ size = 'regular' }: { size?: 'regular' | 'large' }) {
  return (
    <span className="m-meetup-date" data-size={size} aria-hidden="true">
      <span className="m-meetup-date-month">Feb</span>
      <span className="m-meetup-date-day">27</span>
      <span className="m-meetup-date-weekday">Samstag</span>
    </span>
  )
}

export function SeeheimMeetupCard() {
  return (
    <section className="m-meetup-banner" aria-labelledby="seeheim-banner-title">
      <CampusDrawing className="m-meetup-banner-art" />
      <div className="m-meetup-banner-main">
        <DateTile />
        <div className="m-meetup-banner-copy">
          <p className="m-meetup-kicker">Community-Event · Vor Ort<span className="m-meetup-preview-pill">Admin-Vorschau</span></p>
          <h2 id="seeheim-banner-title">{SEEHEIM_MEETUP_TITLE}</h2>
          <p className="m-meetup-banner-meta"><time dateTime={SEEHEIM_MEETUP_DATE}>Sa., 27. Februar 2027</time> · Lufthansa Group Hotel &amp; Campus Seeheim</p>
        </div>
      </div>
      <Link className="m-meetup-cta" href={SEEHEIM_MEETUP_PATH}>
        Event ansehen <ArrowRight aria-hidden="true" />
      </Link>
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

      <header className="m-meetup-hero">
        <CampusDrawing className="m-meetup-hero-art" />
        <div className="m-meetup-hero-copy">
          <p className="m-meetup-kicker">Community-Event · Admin-Vorschau</p>
          <h1 className="m-meetup-hero-title">{SEEHEIM_MEETUP_TITLE}</h1>
          <p className="m-meetup-hero-intro">In Seeheim feiern wir gemeinsam den Abschluss der Mentorship. Lerne die Menschen hinter den Namen persönlich kennen, tausche Erfahrungen aus und stoß mit uns auf die gemeinsame Zeit an.</p>
          <dl className="m-meetup-facts">
            <div><dt>Termin</dt><dd><time dateTime={SEEHEIM_MEETUP_DATE}>Samstag, 27. Februar 2027</time></dd></div>
            <div><dt>Zeit</dt><dd>9:30 bis ca. 16:30 Uhr</dd></div>
            <div><dt>Ort</dt><dd>Lufthansa Group Hotel &amp; Campus Seeheim</dd></div>
          </dl>
        </div>
        <DateTile size="large" />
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
            {campusImageSrc && (
              <figure className="m-meetup-campus">
                <Image src={campusImageSrc} width={1180} height={817} unoptimized preload alt="Illustration des Lufthansa Campus Seeheim mit gelben Fassaden und Blick auf die Umgebung" />
                <figcaption>Illustration aus dem Angebot von Lufthansa Seeheim</figcaption>
              </figure>
            )}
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
