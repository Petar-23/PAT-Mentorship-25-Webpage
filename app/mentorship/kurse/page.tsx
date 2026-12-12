// Tab „Kurse“ der mobilen Tab-Leiste: alle Kurse mit Fortschritt, ein Tipp öffnet die Modulübersicht.
export const dynamic = 'force-dynamic'
export const metadata = { title: 'Alle Kurse' }

import { auth } from '@clerk/nextjs/server'
import { Sidebar } from '@/components/Sidebar'
import { MentorshipCoursesContent } from '@/components/mentorship/home-content'
import { getIsAdmin } from '@/lib/authz'
import { getMentorshipAccessState } from '@/lib/mentorship-access'
import { getMentorshipCourseProgress } from '@/lib/mentorship-dashboard'
import { getSidebarData } from '@/lib/sidebar-data'

export default async function MentorshipCoursesPage() {
  const { userId, sessionClaims } = await auth()
  const [isAdmin, sidebar, access] = await Promise.all([
    getIsAdmin(userId ?? undefined, sessionClaims),
    getSidebarData(),
    userId ? getMentorshipAccessState(userId, sessionClaims) : Promise.resolve(null),
  ])
  const courses = await getMentorshipCourseProgress(
    isAdmin ? null : userId ?? null,
    sidebar.kurseForSidebar,
    sidebar.savedSidebarOrder,
    access?.contentCutoff ?? null
  )

  return (
    <div className="m-workspace">
      <div className="m-desktop-sidebar hidden xl:block">
        <Sidebar kurse={sidebar.kurseForSidebar} pages={sidebar.pagesForSidebar} savedSidebarOrder={sidebar.savedSidebarOrder} isAdmin={isAdmin} />
      </div>
      <div className="m-page-scroll">
        <MentorshipCoursesContent courses={courses} />
      </div>
    </div>
  )
}
