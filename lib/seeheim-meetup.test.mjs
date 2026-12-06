import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import {
  SEEHEIM_MEETUP_PATH, SEEHEIM_SALES_END, canSeeSeeheimMeetup, isSeeheimMeetupUpcoming, isSeeheimSaleOpen,
  SEEHEIM_SEAT_HOLD_MINUTES, seeheimCheckoutExpiry, seatsLabel, seeheimMeetupEnv, seeheimPriceLabel, seeheimTicketState,
} from './seeheim-meetup.mjs'

const source = (path) => readFileSync(new URL('..' + path, import.meta.url), 'utf8')

test('members see the meetup only once it is public; before that admins on a preview', () => {
  const member = { userId: 'member', isAdmin: false, vercelEnv: 'production' }
  assert.equal(canSeeSeeheimMeetup(member), false)
  assert.equal(canSeeSeeheimMeetup({ ...member, publicFlag: '1' }), true)
  assert.equal(canSeeSeeheimMeetup({ ...member, userId: null, publicFlag: '1' }), false)
  const admin = { userId: 'admin', isAdmin: true, vercelEnv: 'preview' }
  assert.equal(canSeeSeeheimMeetup(admin), true)
  assert.equal(canSeeSeeheimMeetup({ ...admin, vercelEnv: 'production' }), false)
  assert.equal(canSeeSeeheimMeetup({ ...admin, vercelEnv: undefined, nodeEnv: 'development', localPreview: '1' }), true)
  assert.equal(canSeeSeeheimMeetup({ ...admin, vercelEnv: undefined, nodeEnv: 'production', localPreview: '1' }), false)
})

test('environment switches: price id, at most 18 guest tickets', () => {
  assert.deepEqual(
    { priceId: seeheimMeetupEnv({ STRIPE_PRICE_ID_SEEHEIM_TICKET: ' price_1 ' }).priceId, capacity: seeheimMeetupEnv({}).capacity },
    { priceId: 'price_1', capacity: 18 },
  )
  assert.equal(seeheimMeetupEnv({ SEEHEIM_MEETUP_CAPACITY: '30' }).capacity, 18)
  assert.equal(seeheimMeetupEnv({ SEEHEIM_MEETUP_CAPACITY: '0' }).capacity, 18)
  assert.equal(seeheimMeetupEnv({ SEEHEIM_MEETUP_CAPACITY: '12' }).capacity, 12)
  // Production is public by default; =0 hides it again, previews stay admin-only.
  assert.equal(seeheimMeetupEnv({ VERCEL_ENV: 'production' }).publicFlag, '1')
  assert.equal(seeheimMeetupEnv({ VERCEL_ENV: 'production', SEEHEIM_MEETUP_PUBLIC: '0' }).publicFlag, '0')
  assert.equal(seeheimMeetupEnv({ VERCEL_ENV: 'preview' }).publicFlag, undefined)
  assert.equal(canSeeSeeheimMeetup({ userId: 'u', isAdmin: false, ...seeheimMeetupEnv({ VERCEL_ENV: 'production', SEEHEIM_MEETUP_PUBLIC: '0' }) }), false)
})

test('Stripe expiry survives preparation delay and ends before the seat hold', () => {
  const claimedAt = new Date('2026-12-06T07:02:46.987Z')
  const holdEndsAt = new Date(claimedAt.getTime() + SEEHEIM_SEAT_HOLD_MINUTES * 60_000)
  const delayed = new Date(claimedAt.getTime() + 120_000)
  const expiry = seeheimCheckoutExpiry(holdEndsAt, delayed)
  assert.ok(expiry - Math.ceil(delayed.getTime() / 1000) >= 31 * 60)
  assert.ok(holdEndsAt.getTime() - expiry * 1000 >= 60_000)
  assert.equal(seeheimCheckoutExpiry(holdEndsAt, new Date(claimedAt.getTime() + 300_000)), null)
})

test('sales run until the sales end and can be switched off', () => {
  const before = new Date('2027-01-10T12:00:00Z')
  assert.equal(isSeeheimSaleOpen({ now: before }), true)
  assert.equal(isSeeheimSaleOpen({ salesFlag: 'off', now: before }), false)
  assert.equal(isSeeheimSaleOpen({ now: new Date(Date.parse(SEEHEIM_SALES_END) + 1000) }), false)
  assert.equal(isSeeheimMeetupUpcoming(new Date('2027-02-27T20:00:00+01:00')), true)
  assert.equal(isSeeheimMeetupUpcoming(new Date('2027-02-28T00:00:01+01:00')), false)
})

test('ticket panel states: only a verified payment books a seat', () => {
  const base = { saleOpen: true, capacity: null, takenSeats: 12, ownStatus: null, returnedFromCheckout: false }
  assert.equal(seeheimTicketState(base).kind, 'open')
  assert.equal(seeheimTicketState({ ...base, ownStatus: 'paid' }).kind, 'booked')
  assert.equal(seeheimTicketState({ ...base, ownStatus: 'pending', returnedFromCheckout: true }).kind, 'confirming')
  assert.equal(seeheimTicketState({ ...base, returnedFromCheckout: true }).kind, 'open')
  assert.equal(seeheimTicketState({ ...base, saleOpen: false }).kind, 'closed')
  assert.equal(seeheimTicketState({ ...base, capacity: 12 }).kind, 'soldOut')
  assert.equal(seeheimTicketState({ ...base, capacity: 12, ownStatus: 'pending' }).kind, 'open')
  assert.equal(seeheimTicketState({ ...base, saleOpen: false, ownStatus: 'paid' }).kind, 'booked')
})

test('labels: final price with VAT, seats only when few are left', () => {
  assert.equal(seeheimPriceLabel().replace(/\s/g, ' '), '149 € inkl. MwSt.')
  assert.equal(seatsLabel(null), null)
  assert.equal(seatsLabel(40), null)
  assert.equal(seatsLabel(3), 'Noch 3 Plätze')
  assert.equal(seatsLabel(1), 'Nur noch 1 Platz')
  assert.equal(seatsLabel(0), 'Ausverkauft')
})

test('dashboard, event page and checkout route all apply the gate', () => {
  assert.match(source('/app/mentorship/page.tsx'), /showMeetup = isSeeheimMeetupUpcoming\(\) && canSeeSeeheimMeetup\(/)
  const page = source(SEEHEIM_MEETUP_PATH.replace('/mentorship/', '/app/mentorship/') + '/page.tsx')
  assert.match(page, /if \(!userId \|\| !canSeeSeeheimMeetup\([\s\S]+?\)\) notFound\(\)[\s\S]+SEEHEIM_CAMPUS_ILLUSTRATION_WEBP/)
  const route = source('/app/api/events/seeheim/checkout/route.ts')
  assert.match(route, /canSeeSeeheimMeetup\([\s\S]+getMentorshipAccessState\([\s\S]+startSeeheimCheckout\(/)
})

test('checkout is a one-time payment with tax-inclusive Stripe Tax; seats are held under a lock', () => {
  const tickets = source('/lib/seeheim-tickets.ts')
  assert.match(tickets, /mode: 'payment'/)
  assert.match(tickets, /unit_amount: SEEHEIM_TICKET_PRICE_CENTS, tax_behavior: 'inclusive'/)
  assert.doesNotMatch(tickets, /sendCortanaTelegram/)
  // Previews and local builds refuse a live key before anything reaches Stripe.
  assert.match(tickets, /!production && key\.startsWith\('sk_live'\)/)
  assert.match(tickets, /export async function ensureSeeheimTicketPrice\(\) \{\s+assertSeeheimStripeModeAllowed\(\)/)
  // The return from Stripe is verified against Stripe on the server.
  assert.match(tickets, /stripe\.checkout\.sessions\.retrieve\(pending\.stripeSessionId\)/)
  assert.match(tickets, /automatic_tax: \{ enabled: true \}/)
  assert.match(tickets, /pg_advisory_xact_lock/)
  assert.match(tickets, /if \(session\.payment_status !== 'paid'\)/)
  assert.doesNotMatch(source('/components/mentorship/seeheim-ticket-panel.tsx'), /status: 'paid'|eventTicket/)
})

test('webhook routes Seeheim sessions before the mentorship paths and frees expired seats', () => {
  const handler = source('/lib/stripe-webhook-handler.ts')
  assert.match(handler, /case 'checkout\.session\.completed': \{\s+const session = [^\n]+\n\s+if \(isSeeheimTicketSession\(session\)\)/)
  assert.match(handler, /case 'checkout\.session\.expired'[\s\S]+handleSeeheimCheckoutExpired/)
  assert.match(handler, /case 'charge\.refunded'[\s\S]+handleSeeheimChargeRefunded/)
})
