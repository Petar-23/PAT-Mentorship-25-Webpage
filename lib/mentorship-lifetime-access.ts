import 'server-only'

import type Stripe from 'stripe'
import { prisma, withPrismaRetry } from '@/lib/prisma'
import { getAccessPriceIdsFromEnv, stripe } from '@/lib/stripe'
import { listPayPalSubscriptionTransactions } from '@/lib/paypal'
import { CHECKOUT_PRODUCT } from '@/lib/checkout-guest.mjs'
import {
  evaluateLifetimeAccess,
  type LifetimeEvaluation,
  type LifetimePayment,
} from '@/lib/mentorship-lifetime-rule.mjs'

// Dauerhafter Zugang nach 12 bezahlten Monaten (Inhalte des entsprechenden Jahrgangs): liest die Zahlungshistorie aus Stripe und PayPal,
// wendet die Regel aus lib/mentorship-lifetime-rule.mjs an und merkt sich das Ergebnis in
// MentorshipLifetimeAccess. Der Zugangscheck (lib/mentorship-access.ts) liest nur diese Zeile; Stripe bzw.
// PayPal werden nur gefragt, wenn es für den User noch keine Zeile gibt, bei Zahlungen (Webhook) und beim
// Abo-Ende (Webhook, PayPal-Cron).

/** Alter M25-Preis: steht nicht mehr in STRIPE_ACCESS_PRICE_IDS, zählt aber für die 12 Monate. */
const LEGACY_MENTORSHIP_PRICE_IDS = ['price_1QNjN2I298HTtkSKnHPKgskR']

export type LifetimeAccess = {
  contentCutoff: Date | null
  cohort: string | null
  paidMonths: number
  source: string
}

export type LifetimeSyncResult = {
  userId: string
  evaluation: LifetimeEvaluation
  granted: boolean
  /** true: in diesem Lauf neu freigeschaltet */
  newlyGranted: boolean
  sources: { stripeCustomerIds: string[]; paypalSubscriptionIds: string[] }
  dryRun: boolean
}

function mentorshipPriceIds(): Set<string> {
  return new Set(
    [
      ...getAccessPriceIdsFromEnv(),
      ...(process.env.STRIPE_PRICE_ID ?? '').split(','),
      ...LEGACY_MENTORSHIP_PRICE_IDS,
    ]
      .map((id) => id.trim())
      .filter((id) => id.length > 0)
  )
}

function unixToDate(unix: number | null | undefined): Date | null {
  if (!unix || !Number.isFinite(unix)) return null
  return new Date(unix * 1000)
}

function rowToAccess(row: {
  grantedAt: Date | null
  revokedAt: Date | null
  contentCutoff: Date | null
  cohort?: string | null
  paidMonths: number
  source: string
} | null): LifetimeAccess | null {
  if (!row?.grantedAt || row.revokedAt) return null
  return { contentCutoff: row.contentCutoff, cohort: row.cohort ?? null, paidMonths: row.paidMonths, source: row.source }
}

/** Ist das eine Mentorship-Rechnung? Raid Map und fremde Produkte zählen nie. */
function mentorshipLines(invoice: Stripe.Invoice, priceIds: Set<string>): Stripe.InvoiceLineItem[] {
  const product = invoice.subscription_details?.metadata?.product?.trim()
  if (product && product !== CHECKOUT_PRODUCT) return []

  const lines = invoice.lines?.data ?? []
  const matching = lines.filter((line) => {
    const priceId = line.price?.id
    return typeof priceId === 'string' && priceIds.has(priceId)
  })
  if (matching.length > 0) return matching

  // Neue Checkouts tragen metadata.product = mentorship am Abo, auch falls der Preis (noch) nicht in der Liste steht.
  return product === CHECKOUT_PRODUCT ? lines : []
}

function isInvoiceRefunded(invoice: Stripe.Invoice): boolean {
  const credited = invoice.post_payment_credit_notes_amount ?? 0
  if (invoice.amount_paid > 0 && credited >= invoice.amount_paid) return true
  const charge = invoice.charge
  if (charge && typeof charge === 'object') {
    // Voll erstattet oder per Rückbuchung (Dispute) angefochten: zählt nicht als bezahlter Monat.
    if (charge.refunded || charge.disputed) return true
  }
  return false
}

async function findStripeCustomerIds(userId: string): Promise<string[]> {
  const ids = new Set<string>()

  const row = await withPrismaRetry(
    () => prisma.userSubscription.findUnique({ where: { userId }, select: { stripeCustomerId: true } }),
    { label: 'Read Stripe customer for lifetime access' }
  )
  if (row?.stripeCustomerId) ids.add(row.stripeCustomerId)

  const customers = await stripe.customers.search({ query: `metadata['userId']:'${userId}'` })
  for (const customer of customers.data) {
    if ('deleted' in customer && customer.deleted) continue
    // Raid-Map-/Research-Customers (USD) tragen eigene Produkt-Metadaten und haben keine Mentorship-Rechnungen.
    ids.add(customer.id)
  }

  return Array.from(ids)
}

async function loadStripePayments(customerIds: string[]): Promise<LifetimePayment[]> {
  const priceIds = mentorshipPriceIds()
  const payments: LifetimePayment[] = []

  for (const customerId of customerIds) {
    const invoices = stripe.invoices.list({
      customer: customerId,
      status: 'paid',
      limit: 100,
      expand: ['data.charge'],
    })

    for await (const invoice of invoices) {
      const lines = mentorshipLines(invoice, priceIds)
      if (lines.length === 0) continue

      const starts = lines.map((line) => line.period?.start).filter((v): v is number => Number.isFinite(v))
      const ends = lines.map((line) => line.period?.end).filter((v): v is number => Number.isFinite(v))
      const paidAt =
        unixToDate(invoice.status_transitions?.paid_at) ?? unixToDate(invoice.created) ?? new Date(0)

      payments.push({
        paidAt,
        periodStart: starts.length ? unixToDate(Math.min(...starts)) : null,
        periodEnd: ends.length ? unixToDate(Math.max(...ends)) : null,
        amount: invoice.amount_paid,
        refunded: isInvoiceRefunded(invoice),
      })
    }
  }

  return payments
}

async function loadPayPalPayments(subscriptionIds: string[]): Promise<LifetimePayment[]> {
  const payments: LifetimePayment[] = []
  for (const subscriptionId of subscriptionIds) {
    const transactions = await listPayPalSubscriptionTransactions(subscriptionId)
    for (const tx of transactions) {
      if (tx.status !== 'COMPLETED' && tx.status !== 'PARTIALLY_REFUNDED') continue
      const paidAt = new Date(tx.time)
      if (!Number.isFinite(paidAt.getTime())) continue
      payments.push({ paidAt, amount: tx.grossAmount, refunded: false })
    }
  }
  return payments
}

/**
 * Prüft die Zahlungshistorie eines Users und speichert das Ergebnis. Ein einmal erteilter Zugang wird hier nie
 * automatisch entzogen (z. B. wenn ein alter Stripe-Customer gelöscht wurde); entziehen geht nur über revokedAt.
 * Manuelle Einträge (source = manual) und entzogene Einträge bleiben unverändert.
 */
export async function syncLifetimeAccess(
  userId: string,
  options: { dryRun?: boolean } = {}
): Promise<LifetimeSyncResult> {
  const dryRun = options.dryRun === true

  const [stripeCustomerIds, paypalRows] = await Promise.all([
    findStripeCustomerIds(userId),
    withPrismaRetry(
      () =>
        prisma.payPalSubscriber.findMany({
          where: { userId },
          select: { paypalSubscriptionId: true },
        }),
      { label: 'Read PayPal subscriptions for lifetime access' }
    ),
  ])
  const paypalSubscriptionIds = paypalRows.map((row) => row.paypalSubscriptionId)

  const [stripePayments, paypalPayments] = await Promise.all([
    loadStripePayments(stripeCustomerIds),
    loadPayPalPayments(paypalSubscriptionIds),
  ])
  const evaluation = evaluateLifetimeAccess({ payments: [...stripePayments, ...paypalPayments] })
  const source = paypalPayments.length > stripePayments.length ? 'paypal' : 'stripe'

  const existing = await withPrismaRetry(
    () => prisma.mentorshipLifetimeAccess.findUnique({ where: { userId } }),
    { label: 'Read lifetime access' }
  )

  const sources = { stripeCustomerIds, paypalSubscriptionIds }
  const alreadyGranted = Boolean(existing?.grantedAt)
  const locked = existing?.source === 'manual' || Boolean(existing?.revokedAt)

  if (locked) {
    if (!dryRun) {
      await prisma.mentorshipLifetimeAccess.update({ where: { userId }, data: { checkedAt: new Date() } })
    }
    return {
      userId,
      evaluation,
      granted: Boolean(rowToAccess(existing)),
      newlyGranted: false,
      sources,
      dryRun,
    }
  }

  const granted = alreadyGranted || evaluation.eligible
  const newlyGranted = granted && !alreadyGranted

  // Bei bestehendem Zugang nie zurückstufen: mehr Monate/späteren Cutoff übernehmen, weniger ignorieren.
  const paidMonths = Math.max(existing?.paidMonths ?? 0, evaluation.paidMonths)
  const contentCutoff =
    existing?.contentCutoff && evaluation.contentCutoff
      ? new Date(Math.max(existing.contentCutoff.getTime(), evaluation.contentCutoff.getTime()))
      : evaluation.contentCutoff ?? existing?.contentCutoff ?? null

  if (!dryRun) {
    const data = {
      source: existing?.source ?? source,
      paidMonths,
      firstPaidAt: evaluation.firstPaidAt ?? existing?.firstPaidAt ?? null,
      contentCutoff,
      cohort: evaluation.cohort ?? existing?.cohort ?? null,
      grantedAt: existing?.grantedAt ?? (evaluation.eligible ? new Date() : null),
      checkedAt: new Date(),
    }
    await withPrismaRetry(
      () =>
        prisma.mentorshipLifetimeAccess.upsert({
          where: { userId },
          create: { userId, ...data },
          update: data,
        }),
      { label: 'Write lifetime access' }
    )
  }

  return { userId, evaluation, granted, newlyGranted, sources, dryRun }
}

/** Wie syncLifetimeAccess, aber nie fatal (Webhooks, Cron). */
export async function safeSyncLifetimeAccess(userId: string, label: string): Promise<LifetimeSyncResult | null> {
  try {
    const result = await syncLifetimeAccess(userId)
    if (result.newlyGranted) {
      console.log(`[lifetime-access] ${label}: dauerhafter Zugang für ${userId} freigeschaltet`, {
        paidMonths: result.evaluation.paidMonths,
        contentCutoff: result.evaluation.contentCutoff?.toISOString() ?? null,
      })
    }
    return result
  } catch (error) {
    console.error(`[lifetime-access] ${label}: Sync für ${userId} fehlgeschlagen`, error)
    return null
  }
}

/**
 * Dauerhafter Zugang des Users, oder null. Gibt es noch keine Zeile, wird die Zahlungshistorie einmalig geprüft
 * (nur für User, die überhaupt einen Stripe-Customer oder ein PayPal-Abo haben).
 */
export async function getLifetimeAccess(userId: string): Promise<LifetimeAccess | null> {
  try {
    const row = await withPrismaRetry(
      () =>
        prisma.mentorshipLifetimeAccess.findUnique({
          where: { userId },
          select: { grantedAt: true, revokedAt: true, contentCutoff: true, cohort: true, paidMonths: true, source: true },
        }),
      { label: 'Read lifetime access' }
    )
    if (row) return rowToAccess(row)

    const [subscription, paypal] = await Promise.all([
      prisma.userSubscription.findUnique({ where: { userId }, select: { stripeCustomerId: true } }),
      prisma.payPalSubscriber.findFirst({ where: { userId }, select: { id: true } }),
    ])
    if (!subscription?.stripeCustomerId && !paypal) return null

    const result = await syncLifetimeAccess(userId)
    if (!result.granted) return null
    return rowToAccess(
      await prisma.mentorshipLifetimeAccess.findUnique({
        where: { userId },
        select: { grantedAt: true, revokedAt: true, contentCutoff: true, cohort: true, paidMonths: true, source: true },
      })
    )
  } catch (error) {
    console.error('[lifetime-access] Lesen fehlgeschlagen:', error)
    return null
  }
}
