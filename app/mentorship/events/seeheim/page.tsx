import { auth } from '@clerk/nextjs/server'
import { notFound } from 'next/navigation'
import { Sidebar } from '@/components/Sidebar'
import { SeeheimMeetupDetails } from '@/components/mentorship/seeheim-meetup'
import { getIsAdmin } from '@/lib/authz'
import { canPreviewSeeheimMeetup } from '@/lib/seeheim-meetup.mjs'
import { getSidebarData } from '@/lib/sidebar-data'

export const dynamic = 'force-dynamic'
export const metadata = { robots: { index: false, follow: false } }

export default async function SeeheimMeetupPage() {
  const { userId, sessionClaims } = await auth()
  const isAdmin = userId ? await getIsAdmin(userId, sessionClaims) : false
  if (!canPreviewSeeheimMeetup({
    userId, isAdmin, vercelEnv: process.env.VERCEL_ENV,
    nodeEnv: process.env.NODE_ENV, localPreview: process.env.SEEHEIM_MEETUP_PREVIEW,
  })) notFound()

  // The hotel illustration stays out of the public repository and is only rendered after the preview gate.
  const campusImage = process.env.SEEHEIM_CAMPUS_ILLUSTRATION_WEBP
  const campusImageSrc = campusImage ? `data:image/webp;base64,${campusImage}` : undefined

  const { kurseForSidebar, pagesForSidebar, savedSidebarOrder } = await getSidebarData()

  return (
    <div className="m-workspace">
      <div className="m-desktop-sidebar hidden xl:block">
        <Sidebar kurse={kurseForSidebar} pages={pagesForSidebar} savedSidebarOrder={savedSidebarOrder} isAdmin={isAdmin} />
      </div>
      <div className="m-page-scroll"><SeeheimMeetupDetails campusImageSrc={campusImageSrc} /></div>
    </div>
  )
}
