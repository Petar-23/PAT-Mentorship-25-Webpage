// Dauerhafter Zugang nach 12 bezahlten Monaten Mentorship.
//
// Regel (Petar, 30.11.2026): Wer 12 Monate bezahlt hat, kann den Content der entsprechenden Mentorship immer
// schauen.
// - Gezählt werden bezahlte Mentorship-Monate, zusammengerechnet, auch mit Pause dazwischen. Eine
//   Monatsrechnung zählt einen Monat, eine Rechnung über einen längeren Zeitraum entsprechend mehr.
//   Rechnungen über 0 € (Testphase, Gutschein) und voll erstattete Zahlungen zählen nicht.
// - Gilt für alle, kein Stichtag (LIFETIME_JOINED_BEFORE = null).
// - "Entsprechende Mentorship" = der Jahrgang (MENTORSHIP_COHORTS), in dem der 12. bezahlte Monat liegt.
//   Dauerhaft sichtbar sind alle Videos und PDFs, die bis zum Ende dieses Jahrgangs erschienen sind
//   (contentCutoff), mindestens aber bis zum Ende der letzten bezahlten Periode. Inhalte späterer Jahrgänge,
//   Live-Calls und die Discord-Rolle gehören nicht dazu.
//
// Reine Funktionen ohne Stripe-/PayPal-/Prisma-Abhängigkeit, damit sie per `node --test` prüfbar sind.

export const LIFETIME_REQUIRED_MONTHS = 12

/**
 * Optionaler Stichtag für die erste Zahlung. null = gilt für alle.
 * @type {Date | null}
 */
export const LIFETIME_JOINED_BEFORE = null

/**
 * Mentorship-Jahrgänge. Ein Jahrgang läuft bis zum Start des nächsten; der letzte 12 Monate ab Start.
 * Nach dem letzten Eintrag geht es jährlich ab demselben Datum weiter (M27 = 01.03.2027 usw.).
 * M26 ist bestätigt (lib/config.ts). M24/M25: Startdaten noch von Petar zu bestätigen.
 */
export const MENTORSHIP_COHORTS = [
  { id: 'M24', start: new Date('2024-03-01T00:00:00+01:00') },
  { id: 'M25', start: new Date('2025-03-01T00:00:00+01:00') },
  { id: 'M26', start: new Date('2026-03-01T00:00:00+01:00') },
]

// Jahrgänge beginnen um Mitternacht deutscher Winterzeit (UTC+1). Jahre in dieser Zeit addieren, damit
// 01.03. in Schaltjahren 01.03. bleibt.
const CET_OFFSET_MS = 60 * 60 * 1000

function addUtcYears(date, years) {
  const next = new Date(date.getTime() + CET_OFFSET_MS)
  next.setUTCFullYear(next.getUTCFullYear() + years)
  return new Date(next.getTime() - CET_OFFSET_MS)
}

/**
 * Jahrgang, in dem ein Zeitpunkt liegt. Vor dem ersten Jahrgang zählt der erste.
 * @param {Date} date
 * @param {{ id: string, start: Date }[]} [cohorts]
 * @returns {{ id: string, start: Date, end: Date }}
 */
export function cohortFor(date, cohorts = MENTORSHIP_COHORTS) {
  const sorted = [...cohorts].sort((a, b) => a.start.getTime() - b.start.getTime())
  for (let i = 0; i < sorted.length; i++) {
    const end = i + 1 < sorted.length ? sorted[i + 1].start : addUtcYears(sorted[i].start, 1)
    if (date < end) return { id: sorted[i].id, start: sorted[i].start, end }
  }
  // Nach dem letzten bekannten Jahrgang: jährlich weiterzählen.
  const last = sorted[sorted.length - 1]
  let start = addUtcYears(last.start, 1)
  let n = Number.parseInt(last.id.replace(/\D/g, ''), 10) + 1
  while (date >= addUtcYears(start, 1)) {
    start = addUtcYears(start, 1)
    n += 1
  }
  return { id: `M${n}`, start, end: addUtcYears(start, 1) }
}

const AVERAGE_MONTH_MS = 30.436875 * 24 * 60 * 60 * 1000

/**
 * @typedef {{
 *   paidAt: Date,
 *   periodStart?: Date | null,
 *   periodEnd?: Date | null,
 *   amount: number,
 *   refunded?: boolean,
 * }} LifetimePayment
 *
 * @typedef {{
 *   eligible: boolean,
 *   paidMonths: number,
 *   firstPaidAt: Date | null,
 *   contentCutoff: Date | null,
 *   cohort: string | null,
 *   reason: 'eligible' | 'not-enough-months' | 'joined-after-promise' | 'no-payments',
 * }} LifetimeEvaluation
 */

/**
 * Wie viele Monate deckt eine bezahlte Rechnung ab? Monatsrechnung = 1, Jahresrechnung = 12.
 * Ohne Periodenangabe (z. B. PayPal) zählt eine Zahlung als ein Monat.
 * @param {LifetimePayment} payment
 */
export function monthsCoveredByPayment(payment) {
  const start = payment.periodStart instanceof Date ? payment.periodStart.getTime() : NaN
  const end = payment.periodEnd instanceof Date ? payment.periodEnd.getTime() : NaN
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return 1
  return Math.max(1, Math.round((end - start) / AVERAGE_MONTH_MS))
}

/**
 * Ende des Zeitraums, den eine Zahlung abdeckt. Ohne Periodenangabe: Zahltag + ein Monat.
 * @param {LifetimePayment} payment
 */
export function coveredUntil(payment) {
  if (payment.periodEnd instanceof Date && Number.isFinite(payment.periodEnd.getTime())) {
    return payment.periodEnd
  }
  const until = new Date(payment.paidAt.getTime())
  until.setUTCMonth(until.getUTCMonth() + 1)
  return until
}

/** @param {LifetimePayment} payment */
export function countsAsPaid(payment) {
  return (
    payment.paidAt instanceof Date &&
    Number.isFinite(payment.paidAt.getTime()) &&
    Number.isFinite(payment.amount) &&
    payment.amount > 0 &&
    payment.refunded !== true
  )
}

/**
 * @param {{ payments: LifetimePayment[], joinedBefore?: Date | null, requiredMonths?: number, cohorts?: { id: string, start: Date }[] }} params
 * @returns {LifetimeEvaluation}
 */
export function evaluateLifetimeAccess({
  payments,
  joinedBefore = LIFETIME_JOINED_BEFORE,
  requiredMonths = LIFETIME_REQUIRED_MONTHS,
  cohorts = MENTORSHIP_COHORTS,
}) {
  const paid = payments
    .filter(countsAsPaid)
    .sort((a, b) => (a.periodStart ?? a.paidAt).getTime() - (b.periodStart ?? b.paidAt).getTime())
  if (paid.length === 0) {
    return { eligible: false, paidMonths: 0, firstPaidAt: null, contentCutoff: null, cohort: null, reason: 'no-payments' }
  }

  let paidMonths = 0
  let firstPaidAt = paid[0].paidAt
  let lastCovered = coveredUntil(paid[0])
  /** @type {{ id: string, start: Date, end: Date } | null} */
  let cohort = null

  for (const payment of paid) {
    const months = monthsCoveredByPayment(payment)
    // Monat, in dem die Schwelle erreicht wird: Beginn dieser Zahlung + bereits fehlende Monate.
    if (!cohort && paidMonths + months >= requiredMonths) {
      const missing = requiredMonths - paidMonths - 1
      const at = new Date((payment.periodStart ?? payment.paidAt).getTime())
      at.setUTCMonth(at.getUTCMonth() + Math.max(0, missing))
      cohort = cohortFor(at, cohorts)
    }
    paidMonths += months
    if (payment.paidAt < firstPaidAt) firstPaidAt = payment.paidAt
    const until = coveredUntil(payment)
    if (until > lastCovered) lastCovered = until
  }

  if (joinedBefore && firstPaidAt >= joinedBefore) {
    return { eligible: false, paidMonths, firstPaidAt, contentCutoff: lastCovered, cohort: null, reason: 'joined-after-promise' }
  }

  if (!cohort) {
    return { eligible: false, paidMonths, firstPaidAt, contentCutoff: lastCovered, cohort: null, reason: 'not-enough-months' }
  }

  const contentCutoff = cohort.end > lastCovered ? cohort.end : lastCovered
  return { eligible: true, paidMonths, firstPaidAt, contentCutoff, cohort: cohort.id, reason: 'eligible' }
}

/**
 * Ist ein Inhalt (Video/PDF) für ein Mitglied mit dauerhaftem Zugang sichtbar?
 * contentCutoff = null heißt: keine Einschränkung (aktives Abo, Admin, manuell freigeschaltet).
 * @param {Date | string | null | undefined} createdAt
 * @param {Date | null | undefined} contentCutoff
 */
export function isWithinContentCutoff(createdAt, contentCutoff) {
  if (!contentCutoff) return true
  const created = createdAt instanceof Date ? createdAt.getTime() : Date.parse(String(createdAt ?? ''))
  if (!Number.isFinite(created)) return false
  return created <= contentCutoff.getTime()
}
