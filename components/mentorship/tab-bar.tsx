'use client'

// Mobil und Tablet: schwebende Tab-Leiste wie in der iOS-App. "Kurse" öffnet das Menü mit allen Kursen,
// die anderen Tabs führen direkt zur Seite. Auf Lektionsseiten blendet die Shell die Leiste aus.

import { usePathname, useRouter } from 'next/navigation'
import { BookOpen, House, SlidersHorizontal, Users } from '@/components/mentorship/icons'
import { GlassTabs } from '@/components/liquid-glass/glass-tabs'
import { useMentorshipMobileNavigation } from '@/components/mentorship/shell'

type Tab = 'home' | 'courses' | 'community' | 'indicators'

const routes: Record<Exclude<Tab, 'courses'>, string> = {
  home: '/mentorship',
  community: '/mentorship/discord',
  indicators: '/mentorship/indicators',
}

function tabForPath(pathname: string): Tab {
  if (pathname === '/mentorship') return 'home'
  if (pathname.startsWith('/mentorship/discord')) return 'community'
  if (pathname.startsWith('/mentorship/indicators')) return 'indicators'
  return 'courses'
}

export function MentorshipTabBar() {
  const pathname = usePathname() ?? '/mentorship'
  const router = useRouter()
  const { open, setOpen, container } = useMentorshipMobileNavigation()
  const value: Tab = open ? 'courses' : tabForPath(pathname)

  function select(next: Tab) {
    if (next === 'courses') {
      if (container) setOpen(true)
      return
    }
    setOpen(false)
    if (routes[next] !== pathname) router.push(routes[next])
  }

  return (
    <nav className="m-tabbar" aria-label="Bereiche">
      {/* Auf Kursseiten ist "Kurse" schon gewählt; ein erneuter Tipp öffnet trotzdem das Menü. */}
      <div className="m-tabbar-surface" onClickCapture={event => {
        if ((event.target as HTMLElement).closest('[role="radio"]')?.querySelector('[data-tab="courses"]')) select('courses')
      }}>
        <GlassTabs aria-label="Bereiche" size="lg" value={value} onValueChange={select} highlightClassName="m-glass-highlight"
          options={[
            { value: 'home', label: 'Übersicht', icon: <House aria-hidden="true" /> },
            { value: 'courses', label: 'Kurse', icon: <BookOpen aria-hidden="true" data-tab="courses" /> },
            { value: 'community', label: 'Community', icon: <Users aria-hidden="true" /> },
            { value: 'indicators', label: 'Indikatoren', icon: <SlidersHorizontal aria-hidden="true" /> },
          ]} />
      </div>
    </nav>
  )
}
