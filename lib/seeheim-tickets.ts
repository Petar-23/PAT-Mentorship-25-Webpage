import 'server-only'

import type Stripe from 'stripe'
import { prisma, withPrismaRetry } from '@/lib/prisma'
import { stripe } from '@/lib/stripe'
import {
  SEEHEIM_EVENT_SLUG, SEEHEIM_HOTEL_BOOKED_PEOPLE, SEEHEIM_MEETUP_PATH, SEEHEIM_PRICE_LOOKUP_KEY, SEEHEIM_TICKET_PRICE_CENTS, SEEHEIM_SEAT_HOLD_MINUTES, SEEHEIM_TICKET_PRODUCT,
  SEEHEIM_SALES_END, SEEHEIM_TICKET_TERMS, SEEHEIM_HOSTS, isSeeheimSaleOpen, seeheimCheckoutExpiry, seeheimMeetupEnv, seeheimPriceLabel, seeheimTicketState,
} from '@/lib/seeheim-meetup.mjs'
import type { SeeheimTicketView } from '@/components/mentorship/seeheim-ticket-panel'

// Seeheim-Ticket: einmalige Zahlung (kein Abo). Ablauf:
// 1. Checkout-Start hält einen Platz (status "pending", 36 Minuten) unter einer Transaktionssperre,
//    damit nie mehr Plätze vergeben werden als SEEHEIM_MEETUP_CAPACITY.
// 2. Erst checkout.session.completed mit payment_status "paid" bucht den Platz (status "paid").
//    Die Rückkehr vom Checkout allein bucht nichts.
// 3. checkout.session.expired gibt den Platz wieder frei, charge.refunded markiert eine Erstattung.

let cachedPriceId: string | null = null

/**
 * The Stripe price for the ticket: STRIPE_PRICE_ID_SEEHEIM_TICKET if set, otherwise the price with the
 * lookup key, created on first use in whatever Stripe mode this deployment runs (live on production,
 * test on previews). 149 € is the final amount: the price is tax-inclusive, Stripe Tax takes the VAT out.
 */
/**
 * Safety net for test runs: a preview or local build must never touch live Stripe. If one runs with a
 * live key by mistake, ticket sales and product creation stop there.
 */
export function assertSeeheimStripeModeAllowed() {
  const key = process.env.STRIPE_SECRET_KEY ?? ''
  const production = process.env.VERCEL_ENV === 'production'
  if (!production && key.startsWith('sk_live')) {
    throw new Error('Seeheim-Tickets: Vorschau und Entwicklung dürfen nicht mit dem Live-Stripe-Schlüssel laufen.')
  }
}

export async function ensureSeeheimTicketPrice() {
  assertSeeheimStripeModeAllowed()
  const configured = seeheimMeetupEnv().priceId
  if (configured) return configured
  if (cachedPriceId) return cachedPriceId
  const found = await stripe.prices.list({ lookup_keys: [SEEHEIM_PRICE_LOOKUP_KEY], active: true, limit: 1 })
  if (found.data[0]) return (cachedPriceId = found.data[0].id)
  const product = await stripe.products.create({
    name: 'Ticket PAT Community-Meetup Seeheim',
    description: 'Samstag, 27. Februar 2027, Lufthansa Group Hotel & Campus Seeheim. Programm, Mittagsbuffet und Kaffee.',
    metadata: { product: SEEHEIM_TICKET_PRODUCT, eventSlug: SEEHEIM_EVENT_SLUG },
  }, { idempotencyKey: `${SEEHEIM_PRICE_LOOKUP_KEY}-product` })
  try {
    const price = await stripe.prices.create({
      product: product.id, currency: 'eur', unit_amount: SEEHEIM_TICKET_PRICE_CENTS, tax_behavior: 'inclusive',
      lookup_key: SEEHEIM_PRICE_LOOKUP_KEY, metadata: { product: SEEHEIM_TICKET_PRODUCT },
    }, { idempotencyKey: `${SEEHEIM_PRICE_LOOKUP_KEY}-price` })
    return (cachedPriceId = price.id)
  } catch (error) {
    // Another request created it at the same moment: the lookup key is unique, so read it back.
    const again = await stripe.prices.list({ lookup_keys: [SEEHEIM_PRICE_LOOKUP_KEY], active: true, limit: 1 })
    if (again.data[0]) return (cachedPriceId = again.data[0].id)
    throw error
  }
}

/** Petar's overview on the event page: paid tickets, revenue and open checkouts, straight from the database. */
export async function getSeeheimSalesOverview() {
  const now = new Date()
  const [paid, pending, refunded] = await withPrismaRetry(() => Promise.all([
    prisma.eventTicket.findMany({ where: { eventSlug: SEEHEIM_EVENT_SLUG, status: 'paid' }, orderBy: { paidAt: 'desc' },
      select: { id: true, email: true, paidAt: true, amountTotal: true } }),
    prisma.eventTicket.count({ where: { eventSlug: SEEHEIM_EVENT_SLUG, status: 'pending', expiresAt: { gt: now } } }),
    prisma.eventTicket.count({ where: { eventSlug: SEEHEIM_EVENT_SLUG, status: 'refunded' } }),
  ]), { label: 'Seeheim sales overview' })
  let priceStatus: { id: string; livemode: boolean } | { error: string }
  try {
    const id = await ensureSeeheimTicketPrice()
    const price = await stripe.prices.retrieve(id)
    priceStatus = { id, livemode: price.livemode }
  } catch (error) {
    console.error('[seeheim] Stripe price check failed:', error)
    priceStatus = { error: error instanceof Error ? error.message : 'Stripe nicht erreichbar' }
  }
  return {
    sold: paid.length, pending, refunded, hotelBooked: SEEHEIM_HOTEL_BOOKED_PEOPLE, hosts: SEEHEIM_HOSTS, guestCapacity: seeheimMeetupEnv().capacity,
    revenueCents: paid.reduce((sum, ticket) => sum + (ticket.amountTotal ?? 0), 0),
    buyers: paid.map(ticket => ({ id: ticket.id, email: ticket.email, paidAt: ticket.paidAt?.toISOString() ?? null })),
    price: priceStatus,
  }
}

const activeSeat = (now: Date) => ({
  eventSlug: SEEHEIM_EVENT_SLUG,
  OR: [{ status: 'paid' }, { status: 'pending', expiresAt: { gt: now } }],
})

export async function getSeeheimTicketOverview(userId: string) {
  const config = seeheimMeetupEnv()
  const now = new Date()
  const [takenSeats, own] = await withPrismaRetry(() => Promise.all([
    prisma.eventTicket.count({ where: activeSeat(now) }),
    prisma.eventTicket.findFirst({
      where: { ...activeSeat(now), userId },
      orderBy: [{ status: 'asc' }, { createdAt: 'desc' }], // "paid" sorts before "pending".
    }),
  ]), { label: 'Seeheim ticket overview' })
  return {
    saleOpen: isSeeheimSaleOpen(config),
    capacity: config.capacity,
    takenSeats,
    ownStatus: (own?.status === 'paid' || own?.status === 'pending' ? own.status : null) as 'paid' | 'pending' | null,
    paidAt: own?.status === 'paid' ? own.paidAt : null,
  }
}

export type SeeheimCheckoutResult =
  | { ok: true; url: string }
  | { ok: false; reason: 'closed' | 'soldOut' | 'alreadyBooked' | 'preparing' }

export async function startSeeheimCheckout(userId: string, email: string): Promise<SeeheimCheckoutResult> {
  const config = seeheimMeetupEnv()
  if (!isSeeheimSaleOpen(config)) return { ok: false, reason: 'closed' }
  assertSeeheimStripeModeAllowed()
  const priceId = await ensureSeeheimTicketPrice()
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL
  if (!baseUrl) throw new Error('Missing NEXT_PUBLIC_APP_URL environment variable')
  const capacity = config.capacity

  const hold = await prisma.$transaction(async tx => {
    // One lock per event: concurrent checkouts queue here, so the count below cannot oversell.
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${SEEHEIM_EVENT_SLUG}))`
    const now = new Date()
    if (!isSeeheimSaleOpen({ ...config, now })) return { kind: 'refused' as const, reason: 'closed' as const }
    const own = await tx.eventTicket.findFirst({ where: { ...activeSeat(now), userId }, orderBy: [{ status: 'asc' }, { createdAt: 'desc' }] })
    if (own?.status === 'paid') return { kind: 'refused' as const, reason: 'alreadyBooked' as const }
    if (own?.status === 'pending') {
      if (own.checkoutUrl && own.expiresAt && own.expiresAt.getTime() > now.getTime() + 61_000) {
        return { kind: 'resume' as const, url: own.checkoutUrl }
      }
      return { kind: 'refused' as const, reason: 'preparing' as const }
    }
    const taken = await tx.eventTicket.count({ where: activeSeat(now) })
    if (capacity && taken >= capacity) return { kind: 'refused' as const, reason: 'soldOut' as const }
    const ticket = await tx.eventTicket.create({ data: {
      eventSlug: SEEHEIM_EVENT_SLUG, userId, email, status: 'pending',
      expiresAt: new Date(now.getTime() + SEEHEIM_SEAT_HOLD_MINUTES * 60_000),
    } })
    return { kind: 'held' as const, ticketId: ticket.id, expiresAt: ticket.expiresAt }
  })

  if (hold.kind === 'refused') return { ok: false, reason: hold.reason }
  if (hold.kind === 'resume') return { ok: true, url: hold.url }

  const metadata = { product: SEEHEIM_TICKET_PRODUCT, eventSlug: SEEHEIM_EVENT_SLUG, userId, ticketId: hold.ticketId }
  const expiresAt = seeheimCheckoutExpiry(hold.expiresAt)
  if (expiresAt === null) {
    await prisma.eventTicket.update({ where: { id: hold.ticketId }, data: { status: 'expired' } })
    throw new Error('Seeheim checkout setup exceeded its time budget')
  }
  let session: Stripe.Checkout.Session
  try {
    session = await stripe.checkout.sessions.create({
      mode: 'payment',
      // Delayed settlement cannot hold a seat past the checkout window.
      payment_method_types: ['card'],
      customer_email: email,
      customer_creation: 'always',
      billing_address_collection: 'required',
      automatic_tax: { enabled: true },
      invoice_creation: { enabled: true, invoice_data: { metadata } },
      locale: 'de',
      line_items: [{ price: priceId, quantity: 1 }],
      expires_at: expiresAt,
      payment_intent_data: { metadata, description: 'Ticket PAT Community-Meetup Seeheim, 27.02.2027' },
      ...(SEEHEIM_TICKET_TERMS ? { custom_text: { submit: { message: SEEHEIM_TICKET_TERMS } } } : {}),
      metadata,
      success_url: `${baseUrl}${SEEHEIM_MEETUP_PATH}?checkout=success`,
      cancel_url: `${baseUrl}${SEEHEIM_MEETUP_PATH}?checkout=cancelled`,
    }, { idempotencyKey: `seeheim-checkout:${hold.ticketId}` })
  } catch (error) {
    // Do not reopen the seat if Stripe might have accepted a timed-out request.
    if (error && typeof error === 'object' && 'type' in error && error.type === 'StripeInvalidRequestError') {
      await prisma.eventTicket.update({ where: { id: hold.ticketId }, data: { status: 'expired' } })
    }
    throw error
  }
  if (!session.url) throw new Error('Stripe returned no checkout url')
  await prisma.eventTicket.update({ where: { id: hold.ticketId }, data: { stripeSessionId: session.id, checkoutUrl: session.url } })
  return { ok: true, url: session.url }
}

export function isSeeheimTicketSession(session: Stripe.Checkout.Session) {
  return session.metadata?.product === SEEHEIM_TICKET_PRODUCT
}

/** checkout.session.completed / async_payment_succeeded: book the seat once Stripe reports it paid. */
export async function handleSeeheimCheckoutPaid(session: Stripe.Checkout.Session) {
  if (session.payment_status !== 'paid') {
    console.log('[seeheim] checkout completed without payment yet, waiting', session.id)
    return
  }
  const ticketId = session.metadata?.ticketId
  const paymentIntent = typeof session.payment_intent === 'string' ? session.payment_intent : session.payment_intent?.id ?? null
  const where = ticketId ? { id: ticketId } : { stripeSessionId: session.id }
  const existing = await prisma.eventTicket.findFirst({ where })
  if (!existing) {
    console.error('[seeheim] paid checkout without ticket row', session.id)
    return
  }
  if (existing.status === 'paid') return // Stripe retries are idempotent.
  // A late payment after the hold expired still counts: the member paid, so they keep the seat.
  await prisma.eventTicket.update({ where: { id: existing.id }, data: {
    status: 'paid', paidAt: new Date(), stripeSessionId: session.id, stripePaymentIntentId: paymentIntent,
    amountTotal: session.amount_total, currency: session.currency,
  } })
  console.log('[seeheim] ticket paid', { ticketId: existing.id, session: session.id })
}

/** checkout.session.expired: the member left the checkout, so the held seat is free again. */
export async function handleSeeheimCheckoutExpired(session: Stripe.Checkout.Session) {
  await prisma.eventTicket.updateMany({ where: { stripeSessionId: session.id, status: 'pending' }, data: { status: 'expired' } })
}

/** charge.refunded: a full refund frees the seat. */
export async function handleSeeheimChargeRefunded(charge: Stripe.Charge) {
  if (!charge.refunded) return
  const paymentIntent = typeof charge.payment_intent === 'string' ? charge.payment_intent : charge.payment_intent?.id
  if (!paymentIntent) return
  const { count } = await prisma.eventTicket.updateMany({ where: { stripePaymentIntentId: paymentIntent, status: 'paid' }, data: { status: 'refunded' } })
  if (count) console.log('[seeheim] ticket refunded, seat is free again', paymentIntent)
}

const salesEndLabel = new Intl.DateTimeFormat('de-DE', { day: 'numeric', month: 'long', timeZone: 'Europe/Berlin' }).format(new Date(SEEHEIM_SALES_END))

/** Everything the ticket panel needs, for one member. */
export async function getSeeheimTicketView(userId: string, checkout?: string): Promise<SeeheimTicketView> {
  // Back from Stripe: ask Stripe directly instead of waiting for the webhook, so the seat is booked
  // as soon as the payment is verified on the server (never on the redirect alone).
  if (checkout === 'success') await verifySeeheimReturn(userId).catch(error => console.error('[seeheim] return check failed:', error))
  const overview = await getSeeheimTicketOverview(userId)
  const state = seeheimTicketState({ ...overview, returnedFromCheckout: checkout === 'success' })
  return {
    ...state, priceLabel: seeheimPriceLabel(), terms: SEEHEIM_TICKET_TERMS, salesEndLabel,
    cancelled: checkout === 'cancelled',
  }
}

async function verifySeeheimReturn(userId: string) {
  const pending = await prisma.eventTicket.findFirst({
    where: { eventSlug: SEEHEIM_EVENT_SLUG, userId, status: 'pending', stripeSessionId: { not: null } },
    orderBy: { createdAt: 'desc' },
  })
  if (!pending?.stripeSessionId) return
  const session = await stripe.checkout.sessions.retrieve(pending.stripeSessionId)
  if (session.metadata?.userId === userId && isSeeheimTicketSession(session)) await handleSeeheimCheckoutPaid(session)
}
