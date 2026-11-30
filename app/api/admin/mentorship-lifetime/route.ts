import { NextResponse } from 'next/server'
import { requireAdminApiAccess } from '@/lib/authz'
import { prisma } from '@/lib/prisma'
import { syncLifetimeAccess, type LifetimeSyncResult } from '@/lib/mentorship-lifetime-access'

export const dynamic = 'force-dynamic'
export const maxDuration = 300

// Admin: dauerhafter Zugang nach 12 bezahlten Monaten, Inhalte des entsprechenden Jahrgangs
// (Regel: lib/mentorship-lifetime-rule.mjs).
//
// GET  /api/admin/mentorship-lifetime?offset=0&limit=40
//      Probelauf: prüft Bestandsmitglieder gegen Stripe/PayPal, schreibt nichts.
// POST /api/admin/mentorship-lifetime  { "action": "sync", "offset": 0, "limit": 40 }
//      Wie GET, speichert aber das Ergebnis (Backfill). In Blöcken aufrufen, bis "nextOffset" null ist.
// POST { "action": "grant", "userId": "user_…", "note": "…" }   manuell freischalten (alle Inhalte)
// POST { "action": "revoke", "userId": "user_…", "note": "…" }  entziehen (z. B. Chargeback)

const MAX_LIMIT = 60

async function candidateUserIds(): Promise<string[]> {
  const [subscriptions, paypal] = await Promise.all([
    prisma.userSubscription.findMany({
      where: { stripeCustomerId: { not: null } },
      select: { userId: true },
    }),
    prisma.payPalSubscriber.findMany({
      where: { userId: { not: null } },
      select: { userId: true },
    }),
  ])
  const ids = new Set<string>()
  for (const row of subscriptions) ids.add(row.userId)
  for (const row of paypal) if (row.userId) ids.add(row.userId)
  return Array.from(ids).sort()
}

function parseRange(offsetRaw: unknown, limitRaw: unknown) {
  const offset = Math.max(0, Number.parseInt(String(offsetRaw ?? '0'), 10) || 0)
  const limit = Math.min(MAX_LIMIT, Math.max(1, Number.parseInt(String(limitRaw ?? '40'), 10) || 40))
  return { offset, limit }
}

async function runBatch(offset: number, limit: number, dryRun: boolean) {
  const userIds = await candidateUserIds()
  const batch = userIds.slice(offset, offset + limit)
  const totalVideos = await prisma.video.count()

  const results: Array<
    | (Pick<LifetimeSyncResult, 'userId' | 'granted' | 'newlyGranted'> & {
        paidMonths: number
        cohort: string | null
        reason: string
        firstPaidAt: string | null
        contentCutoff: string | null
        visibleVideos: number | null
      })
    | { userId: string; error: string }
  > = []

  for (const userId of batch) {
    try {
      const result = await syncLifetimeAccess(userId, { dryRun })
      const cutoff = result.evaluation.contentCutoff
      results.push({
        userId,
        granted: result.granted,
        newlyGranted: result.newlyGranted,
        paidMonths: result.evaluation.paidMonths,
        cohort: result.evaluation.cohort,
        reason: result.evaluation.reason,
        firstPaidAt: result.evaluation.firstPaidAt?.toISOString() ?? null,
        contentCutoff: cutoff?.toISOString() ?? null,
        // Wie viele Videos sähe das Mitglied nach Ende des Abos? Zeigt, ob der Cutoff zu den Inhalten passt.
        visibleVideos:
          result.granted && cutoff ? await prisma.video.count({ where: { createdAt: { lte: cutoff } } }) : null,
      })
    } catch (error) {
      results.push({ userId, error: error instanceof Error ? error.message : String(error) })
    }
  }

  const nextOffset = offset + batch.length < userIds.length ? offset + batch.length : null
  return {
    dryRun,
    totalCandidates: userIds.length,
    offset,
    nextOffset,
    totalVideos,
    granted: results.filter((r) => 'granted' in r && r.granted).length,
    errors: results.filter((r) => 'error' in r).length,
    results,
  }
}

export async function GET(request: Request) {
  const admin = await requireAdminApiAccess()
  if (!admin.ok) return admin.response

  const url = new URL(request.url)
  const { offset, limit } = parseRange(url.searchParams.get('offset'), url.searchParams.get('limit'))
  return NextResponse.json(await runBatch(offset, limit, true))
}

export async function POST(request: Request) {
  const admin = await requireAdminApiAccess()
  if (!admin.ok) return admin.response

  const body = (await request.json().catch(() => ({}))) as {
    action?: string
    offset?: number
    limit?: number
    userId?: string
    note?: string
  }

  if (body.action === 'sync') {
    const { offset, limit } = parseRange(body.offset, body.limit)
    return NextResponse.json(await runBatch(offset, limit, false))
  }

  if (body.action === 'grant' || body.action === 'revoke') {
    const userId = String(body.userId ?? '').trim()
    if (!/^user_[A-Za-z0-9]+$/.test(userId)) {
      return NextResponse.json({ error: 'userId (Clerk, user_…) fehlt' }, { status: 400 })
    }
    const note = body.note ? String(body.note).slice(0, 500) : null
    const now = new Date()
    const data =
      body.action === 'grant'
        ? { source: 'manual', grantedAt: now, revokedAt: null, contentCutoff: null, note, checkedAt: now }
        : { revokedAt: now, note, checkedAt: now }
    const row = await prisma.mentorshipLifetimeAccess.upsert({
      where: { userId },
      create: { userId, source: 'manual', ...data },
      update: data,
    })
    return NextResponse.json({ ok: true, row })
  }

  return NextResponse.json({ error: 'action muss sync, grant oder revoke sein' }, { status: 400 })
}
