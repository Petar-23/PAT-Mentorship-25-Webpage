import { NextResponse } from 'next/server'
import { auth } from '@clerk/nextjs/server'
import { isMentorshipAccessible } from '@/lib/authz'
import { hasMentorshipAccessOverride } from '@/lib/mentorship-access-overrides'
import { getLifetimeAccess } from '@/lib/mentorship-lifetime-access'
import { hasActiveSubscription } from '@/lib/stripe'

export async function GET() {
  const accessible = isMentorshipAccessible()

  let hasSubscription = false
  let lifetimeAccess = false
  let contentCutoff: string | null = null
  try {
    const { userId, sessionClaims } = await auth()
    if (userId) {
      hasSubscription =
        (await hasMentorshipAccessOverride(sessionClaims)) || (await hasActiveSubscription(userId))
      if (!hasSubscription) {
        // Dauerhafter Zugang nach 12 bezahlten Monaten: Inhalte ja, Live/Discord nein.
        const lifetime = await getLifetimeAccess(userId)
        if (lifetime) {
          lifetimeAccess = true
          contentCutoff = lifetime.contentCutoff?.toISOString() ?? null
        }
      }
    }
  } catch (error) {
    console.error('Error checking subscription status:', error)
    hasSubscription = false
  }

  return NextResponse.json({
    accessible,
    startDate: process.env.MENTORSHIP_START_DATE || '2026-03-01T00:00:00+01:00',
    // Die App lässt mit hasSubscription in die Inhalte; dauerhafter Zugang zählt dafür mit.
    hasSubscription: hasSubscription || lifetimeAccess,
    lifetimeAccess,
    contentCutoff,
  })
}

export const dynamic = 'force-dynamic'
