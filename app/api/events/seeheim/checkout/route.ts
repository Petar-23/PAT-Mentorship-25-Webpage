// Checkout für das Seeheim-Ticket (Einmalzahlung, kein Abo). Nur für Mitglieder mit Mentorship-Zugang.
import { auth, currentUser } from '@clerk/nextjs/server'
import { NextResponse } from 'next/server'
import { getIsAdmin } from '@/lib/authz'
import { getEmailFromSessionClaims } from '@/lib/clerk-claims'
import { getMentorshipAccessState } from '@/lib/mentorship-access'
import { canSeeSeeheimMeetup, seeheimMeetupEnv } from '@/lib/seeheim-meetup.mjs'
import { startSeeheimCheckout } from '@/lib/seeheim-tickets'

const messages = {
  closed: 'Der Ticketverkauf ist noch nicht geöffnet.',
  soldOut: 'Leider sind alle Plätze vergeben.',
  alreadyBooked: 'Du hast bereits ein Ticket.',
  preparing: 'Dein Checkout wird gerade vorbereitet oder läuft ab. Versuch es gleich noch einmal.',
} as const

export async function POST() {
  try {
    const { userId, sessionClaims } = await auth()
    if (!userId) return NextResponse.json({ error: 'Bitte melde dich an.' }, { status: 401 })

    const isAdmin = await getIsAdmin(userId, sessionClaims)
    if (!canSeeSeeheimMeetup({ userId, isAdmin, ...seeheimMeetupEnv() })) {
      return NextResponse.json({ error: 'Nicht gefunden.' }, { status: 404 })
    }
    const access = await getMentorshipAccessState(userId, sessionClaims)
    if (!access.allowed) return NextResponse.json({ error: 'Tickets gibt es für Mitglieder der Mentorship.' }, { status: 403 })

    let email = getEmailFromSessionClaims(sessionClaims)
    if (!email) {
      const user = await currentUser()
      email = user?.primaryEmailAddress?.emailAddress ?? null
    }
    if (!email) return NextResponse.json({ error: 'Zu deinem Konto fehlt eine E-Mail-Adresse.' }, { status: 400 })

    const result = await startSeeheimCheckout(userId, email)
    if (!result.ok) return NextResponse.json({ error: messages[result.reason], reason: result.reason }, { status: 409 })
    return NextResponse.json({ url: result.url })
  } catch (error) {
    console.error('[seeheim] checkout failed:', error)
    return NextResponse.json({ error: 'Der Checkout konnte nicht gestartet werden. Bitte versuch es gleich noch einmal.' }, { status: 500 })
  }
}

export const dynamic = 'force-dynamic'
