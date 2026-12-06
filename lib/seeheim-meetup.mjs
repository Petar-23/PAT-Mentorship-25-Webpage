export const SEEHEIM_MEETUP_PATH = '/mentorship/events/seeheim'
export const SEEHEIM_MEETUP_DATE = '2027-02-27'
export const SEEHEIM_MEETUP_TITLE = 'PAT Community-Meetup Seeheim'
export const SEEHEIM_EVENT_SLUG = 'seeheim-2027'
export const SEEHEIM_TICKET_PRODUCT = 'event-seeheim'
/** Final price in cents, VAT included. The Stripe price must use tax_behavior "inclusive". */
export const SEEHEIM_TICKET_PRICE_CENTS = 14900
/** Stripe lookup key of the ticket price, so the code finds the price without a configured id. */
export const SEEHEIM_PRICE_LOOKUP_KEY = 'seeheim-2027-ticket-149-eur'
/** A started checkout holds its seat this long (Stripe's minimum session lifetime is 30 minutes). */
export const SEEHEIM_SEAT_HOLD_MINUTES = 36
/** People covered by hotel offer 281230, including two hosts who do not buy tickets. */
export const SEEHEIM_HOTEL_BOOKED_PEOPLE = 20
export const SEEHEIM_HOSTS = 2
export const SEEHEIM_MAX_GUEST_TICKETS = SEEHEIM_HOTEL_BOOKED_PEOPLE - SEEHEIM_HOSTS

/** @param {Date} holdEndsAt Stripe must have 30 minutes left plus transit headroom. */
export function seeheimCheckoutExpiry(holdEndsAt, now = new Date()) {
  const expiry = Math.floor(holdEndsAt.getTime() / 1000) - 60
  return expiry - Math.ceil(now.getTime() / 1000) >= 31 * 60 ? expiry : null
}
/** Ticket sales close when the final head count goes to the hotel (4 weeks before, see hotel terms). */
export const SEEHEIM_SALES_END = '2027-01-29T23:59:59+01:00'

/**
 * Who may see the meetup. Signed-in members see it once the operator sets SEEHEIM_MEETUP_PUBLIC=1
 * (the mentorship layout already requires mentorship access). Before that, only admins on a Vercel
 * preview, or on a local dev server that opted in, see it.
 * @param {{userId?: string | null, isAdmin: boolean, vercelEnv?: string, nodeEnv?: string, localPreview?: string, publicFlag?: string}} options
 */
export function canSeeSeeheimMeetup({ userId, isAdmin, vercelEnv, nodeEnv, localPreview, publicFlag }) {
  if (!userId) return false
  if (publicFlag === '1') return true
  if (!isAdmin) return false
  return vercelEnv === 'preview' ||
    (!vercelEnv && nodeEnv === 'development' && localPreview === '1')
}

/** Reads the meetup's switches from the environment in one place. */
export function seeheimMeetupEnv(env = process.env) {
  const capacity = Number(env.SEEHEIM_MEETUP_CAPACITY)
  return {
    vercelEnv: env.VERCEL_ENV, nodeEnv: env.NODE_ENV,
    localPreview: env.SEEHEIM_MEETUP_PREVIEW,
    // Live for all members in production unless SEEHEIM_MEETUP_PUBLIC=0 switches it off.
    publicFlag: env.SEEHEIM_MEETUP_PUBLIC?.trim() || (env.VERCEL_ENV === 'production' ? '1' : undefined),
    priceId: env.STRIPE_PRICE_ID_SEEHEIM_TICKET?.trim() || null,
    salesFlag: env.SEEHEIM_TICKET_SALES,
    capacity: Number.isSafeInteger(capacity) && capacity > 0
      ? Math.min(capacity, SEEHEIM_MAX_GUEST_TICKETS) : SEEHEIM_MAX_GUEST_TICKETS,
  }
}

/** The meetup is shown until the day after it. */
export function isSeeheimMeetupUpcoming(now = new Date()) {
  return now.getTime() < Date.parse('2027-02-28T00:00:00+01:00')
}

/**
 * Sales run until the sales end. An operator can lower the hotel-backed capacity.
 * SEEHEIM_TICKET_SALES=off stops sales without hiding the page.
 * @param {{salesFlag?: string, now?: Date}} options
 */
export function isSeeheimSaleOpen({ salesFlag, now = new Date() }) {
  return salesFlag !== 'off' && now.getTime() <= Date.parse(SEEHEIM_SALES_END)
}

/**
 * What the ticket panel shows.
 * @param {{saleOpen: boolean, capacity: number | null, takenSeats: number, ownStatus: 'paid' | 'pending' | null, returnedFromCheckout: boolean}} input
 * @returns {{kind: 'booked' | 'confirming' | 'closed' | 'soldOut' | 'open', seatsLeft: number | null}}
 */
export function seeheimTicketState({ saleOpen, capacity, takenSeats, ownStatus, returnedFromCheckout }) {
  const seatsLeft = capacity ? Math.max(0, capacity - takenSeats) : null
  if (ownStatus === 'paid') return { kind: 'booked', seatsLeft }
  // Only a verified payment (webhook) books a seat. Coming back from Stripe alone just waits for it.
  if (returnedFromCheckout && ownStatus === 'pending') return { kind: 'confirming', seatsLeft }
  if (!saleOpen) return { kind: 'closed', seatsLeft }
  // A member's own unfinished checkout still holds their seat, so they can resume it when sold out.
  if (seatsLeft === 0 && ownStatus !== 'pending') return { kind: 'soldOut', seatsLeft }
  return { kind: 'open', seatsLeft }
}

/** Seats show as a number only when a limit is set and few are left. */
export function seatsLabel(seatsLeft) {
  if (seatsLeft === null) return null
  if (seatsLeft === 0) return 'Ausverkauft'
  if (seatsLeft <= 15) return seatsLeft === 1 ? 'Nur noch 1 Platz' : `Noch ${seatsLeft} Plätze`
  return null
}

/** Cancellation terms shown on the page and in the checkout. Chosen by Petar on 05.12.2026: free until the hotel's head-count deadline, then transferable. */
export const SEEHEIM_TICKET_TERMS = 'Kostenlose Stornierung mit voller Erstattung bis 29. Januar 2027. Danach keine Erstattung, du kannst dein Ticket aber an ein anderes Mitglied der Mentorship übertragen. Schreib uns dafür einfach.'

/** Price as shown to members: the final amount, VAT included. */
export function seeheimPriceLabel(cents = SEEHEIM_TICKET_PRICE_CENTS) {
  return `${new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR', maximumFractionDigits: cents % 100 ? 2 : 0 }).format(cents / 100)} inkl. MwSt.`
}
