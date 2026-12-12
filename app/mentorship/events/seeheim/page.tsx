import { auth } from '@clerk/nextjs/server'
import { notFound } from 'next/navigation'
import { Sidebar } from '@/components/Sidebar'
import { SeeheimMeetupDetails } from '@/components/mentorship/seeheim-meetup'
import { SeeheimTicketPanel } from '@/components/mentorship/seeheim-ticket-panel'
import { getIsAdmin } from '@/lib/authz'
import { canSeeSeeheimMeetup, seeheimMeetupEnv } from '@/lib/seeheim-meetup.mjs'
import { getSeeheimSalesOverview, getSeeheimTicketView } from '@/lib/seeheim-tickets'
import { SeeheimSalesPanel } from '@/components/mentorship/seeheim-sales-panel'
import { getSidebarData } from '@/lib/sidebar-data'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Community-Meetup Seeheim', robots: { index: false, follow: false } }

export default async function SeeheimMeetupPage({ searchParams = Promise.resolve({}) }: { searchParams?: Promise<Record<string, string | string[] | undefined>> }) {
  const { userId, sessionClaims } = await auth()
  const isAdmin = userId ? await getIsAdmin(userId, sessionClaims) : false
  const env = seeheimMeetupEnv()
  if (!userId || !canSeeSeeheimMeetup({ userId, isAdmin, ...env })) notFound()

  const params = await searchParams
  const checkout = typeof params.checkout === 'string' ? params.checkout : undefined

  // The hotel illustration stays out of the public repository and is only rendered after the gate.
  const campusImage = process.env.SEEHEIM_CAMPUS_ILLUSTRATION_WEBP
  const campusImageSrc = campusImage ? `data:image/webp;base64,${campusImage}` : undefined

  const [{ kurseForSidebar, pagesForSidebar, savedSidebarOrder }, ticket, sales] = await Promise.all([
    getSidebarData(), getSeeheimTicketView(userId, checkout), isAdmin ? getSeeheimSalesOverview() : null,
  ])

  return (
    <div className="m-workspace">
      <div className="m-desktop-sidebar hidden xl:block">
        <Sidebar kurse={kurseForSidebar} pages={pagesForSidebar} savedSidebarOrder={savedSidebarOrder} isAdmin={isAdmin} />
      </div>
      <div className="m-page-scroll">
        <SeeheimMeetupDetails campusImageSrc={campusImageSrc} ticket={<SeeheimTicketPanel view={ticket} />} preview={env.publicFlag !== '1'}
          sales={sales ? <SeeheimSalesPanel overview={sales} /> : null} />
      </div>
    </div>
  )
}
