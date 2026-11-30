import 'server-only'

import { cache } from 'react'
import { currentUser } from '@clerk/nextjs/server'
import { getIsAdmin, isMentorshipAccessible } from '@/lib/authz'
import { getEmailFromSessionClaims } from '@/lib/clerk-claims'
import { isMentorshipAccessOverrideEmail } from '@/lib/mentorship-access-overrides'
import { hasActiveSubscription } from '@/lib/stripe'
import { getLifetimeAccess } from '@/lib/mentorship-lifetime-access'

export type MentorshipAccessState = {
  isAdmin: boolean | null
  hasSubscription: boolean
  mentorshipAccessible: boolean
  allowed: boolean
  /** Zugang nur über die 12-Monats-Regel (kein laufendes Abo). */
  lifetime: boolean
  /** Inhalte, die nach diesem Zeitpunkt erschienen sind, bleiben ausgeblendet. null = alles sichtbar. */
  contentCutoff: Date | null
}

// Pro Request nur einmal auswerten (Layout und Seite fragen beide). React cache() vergleicht Argumente per
// Identität; die Session-Claims sind je Aufruf ein neues Objekt, deshalb Cache nur über die userId.
const requestClaims = cache(() => ({ value: undefined as unknown }))
const cachedAccessState = cache((userId: string) =>
  computeMentorshipAccessState(userId, requestClaims().value)
)

export function getMentorshipAccessState(
  userId: string,
  sessionClaims?: unknown
): Promise<MentorshipAccessState> {
  const claims = requestClaims()
  if (sessionClaims !== undefined) claims.value = sessionClaims
  return cachedAccessState(userId)
}

async function computeMentorshipAccessState(
  userId: string,
  sessionClaims?: unknown
): Promise<MentorshipAccessState> {
  const mentorshipAccessible = isMentorshipAccessible()

  // Fast path: bestehende DB-/PayPal-Daten sind günstig und reichen für die meisten Mitglieder.
  const hasSubscription = await hasActiveSubscription(userId)
  if (hasSubscription) {
    return {
      isAdmin: null,
      hasSubscription: true,
      mentorshipAccessible,
      allowed: mentorshipAccessible,
      lifetime: false,
      contentCutoff: null,
    }
  }

  const isAdmin = await getIsAdmin(userId, sessionClaims)
  if (isAdmin) {
    return {
      isAdmin: true,
      hasSubscription: false,
      mentorshipAccessible,
      allowed: true,
      lifetime: false,
      contentCutoff: null,
    }
  }

  // Nur wenn der schnelle Subscription-Check negativ ist, nutzen wir den teureren Email-Fallback.
  let email = getEmailFromSessionClaims(sessionClaims)
  if (!email) {
    const user = await currentUser()
    email = user?.primaryEmailAddress?.emailAddress ?? null
  }

  if (isMentorshipAccessOverrideEmail(email)) {
    return {
      isAdmin: false,
      hasSubscription: true,
      mentorshipAccessible,
      allowed: mentorshipAccessible,
      lifetime: false,
      contentCutoff: null,
    }
  }

  const hasSubscriptionWithFallback = email
    ? await hasActiveSubscription(userId, email)
    : false

  if (hasSubscriptionWithFallback) {
    return {
      isAdmin: false,
      hasSubscription: true,
      mentorshipAccessible,
      allowed: mentorshipAccessible,
      lifetime: false,
      contentCutoff: null,
    }
  }

  // Kein laufendes Abo: dauerhafter Zugang nach 12 bezahlten Monaten (lib/mentorship-lifetime-rule.mjs)?
  const lifetime = await getLifetimeAccess(userId)
  if (lifetime) {
    return {
      isAdmin: false,
      hasSubscription: false,
      mentorshipAccessible,
      allowed: true,
      lifetime: true,
      contentCutoff: lifetime.contentCutoff,
    }
  }

  return {
    isAdmin: false,
    hasSubscription: false,
    mentorshipAccessible,
    allowed: false,
    lifetime: false,
    contentCutoff: null,
  }
}

/** Prisma-Filter für Videos: bei dauerhaftem Zugang nur Inhalte bis zum Cutoff. */
export function videoCutoffWhere(contentCutoff: Date | null) {
  return contentCutoff ? { createdAt: { lte: contentCutoff } } : {}
}

/**
 * Zugang für die Inhalte-APIs (Videos, Kapitel, Module, Kurse). Laufendes Abo und Admins wie bisher, dazu
 * dauerhafter Zugang mit Cutoff.
 */
export async function getMentorshipContentAccess(userId: string, sessionClaims?: unknown) {
  const access = await getMentorshipAccessState(userId, sessionClaims)
  return {
    allowed: access.allowed || access.hasSubscription,
    contentCutoff: access.contentCutoff,
  }
}
