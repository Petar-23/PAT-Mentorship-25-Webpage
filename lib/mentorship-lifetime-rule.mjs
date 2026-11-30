// Dauerhafter Zugang nach 12 bezahlten Monaten Mentorship.
//
// Hintergrund: Von Nov. 2024 bis 10.07.2026 stand auf der Website „Bleib 12 Monate dabei & erhalte dauerhaft
// Zugriff auf alle Materialien“ (Hero, FAQ, Why-Different, Dashboard). Commit d631677 hat das entfernt. Wer in
// diesem Zeitraum eingestiegen ist, hat den Zugang unter diesem Versprechen gekauft.
//
// Regel:
// - Gezählt werden bezahlte Mentorship-Monate, zusammengerechnet, auch mit Pause dazwischen. Eine
//   Monatsrechnung zählt einen Monat, eine Rechnung über einen längeren Zeitraum entsprechend mehr.
//   Rechnungen über 0 € (Testphase, Gutschein) und voll erstattete Zahlungen zählen nicht.
// - Berechtigt ist, wer mindestens 12 Monate bezahlt hat und dessen erste Zahlung vor LIFETIME_JOINED_BEFORE
//   lag (Bestandsschutz). LIFETIME_JOINED_BEFORE = null hieße: gilt für alle.
// - Dauerhaft heißt: Videothek und PDFs, die bis zum Ende der letzten bezahlten Periode erschienen sind
//   (contentCutoff). Neue Inhalte, Live-Calls und die Discord-Rolle gehören nicht dazu.
//
// Reine Funktionen ohne Stripe-/PayPal-/Prisma-Abhängigkeit, damit sie per `node --test` prüfbar sind.

export const LIFETIME_REQUIRED_MONTHS = 12

/** Ende des Tages, an dem das Versprechen von der Website verschwunden ist (10.07.2026, deutsche Zeit). */
export const LIFETIME_JOINED_BEFORE = new Date('2026-07-11T00:00:00+02:00')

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
 * @param {{ payments: LifetimePayment[], joinedBefore?: Date | null, requiredMonths?: number }} params
 * @returns {LifetimeEvaluation}
 */
export function evaluateLifetimeAccess({
  payments,
  joinedBefore = LIFETIME_JOINED_BEFORE,
  requiredMonths = LIFETIME_REQUIRED_MONTHS,
}) {
  const paid = payments.filter(countsAsPaid)
  if (paid.length === 0) {
    return { eligible: false, paidMonths: 0, firstPaidAt: null, contentCutoff: null, reason: 'no-payments' }
  }

  let paidMonths = 0
  let firstPaidAt = paid[0].paidAt
  let contentCutoff = coveredUntil(paid[0])

  for (const payment of paid) {
    paidMonths += monthsCoveredByPayment(payment)
    if (payment.paidAt < firstPaidAt) firstPaidAt = payment.paidAt
    const until = coveredUntil(payment)
    if (until > contentCutoff) contentCutoff = until
  }

  if (joinedBefore && firstPaidAt >= joinedBefore) {
    return { eligible: false, paidMonths, firstPaidAt, contentCutoff, reason: 'joined-after-promise' }
  }

  if (paidMonths < requiredMonths) {
    return { eligible: false, paidMonths, firstPaidAt, contentCutoff, reason: 'not-enough-months' }
  }

  return { eligible: true, paidMonths, firstPaidAt, contentCutoff, reason: 'eligible' }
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
