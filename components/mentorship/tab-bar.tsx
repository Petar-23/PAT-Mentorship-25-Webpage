'use client'

// Mobil und Tablet: schwebende Tab-Leiste wie in der iOS-App. Jeder Tab ist eine Seite; das Menü
// mit allen Inhalten bleibt am Burger oben. Auf Lektionsseiten blendet die Shell die Leiste aus.

import { startTransition, useEffect, useOptimistic } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { useMediaQuery } from '@/hooks/use-media-query'
import { BookOpen, House, SlidersHorizontal, Users } from '@/components/mentorship/icons'
import { GlassTabs } from '@/components/liquid-glass/glass-tabs'
import { shouldConserveResources } from '@/lib/device-resources'

type Tab = 'home' | 'courses' | 'community' | 'indicators'

const routes: Record<Tab, string> = {
  home: '/mentorship',
  courses: '/mentorship/kurse',
  community: '/mentorship/discord',
  indicators: '/mentorship/indicators',
}

// Seiten ohne eigenen Tab (Glossar, Testimonials, Verwaltung) markieren keinen.
const other = /^\/mentorship\/(page|testimonials|create|modul|events)(\/|$)/

function tabForPath(pathname: string): Tab | null {
  if (pathname === '/mentorship') return 'home'
  if (pathname.startsWith('/mentorship/discord')) return 'community'
  if (pathname.startsWith('/mentorship/indicators')) return 'indicators'
  if (pathname.startsWith('/mentorship/') && !other.test(pathname)) return 'courses'
  return null
}

export function MentorshipTabBar() {
  const pathname = usePathname() ?? '/mentorship'
  const router = useRouter()
  // Der Tab springt beim Tippen sofort um, auch wenn die Seite noch lädt.
  const [value, setPending] = useOptimistic(tabForPath(pathname))
  const visible = useMediaQuery('(max-width: 1279px)')

  useEffect(() => {
    // Nur sichtbare Tabs vorbereiten. Keine zusätzlichen Datenbankabfragen für die Desktop-Navigation.
    if (!visible || shouldConserveResources()) return
    for (const href of Object.values(routes)) {
      if (href !== pathname) router.prefetch(href)
    }
  }, [router, visible, pathname])

  function select(next: Tab) {
    if (routes[next] === pathname) return
    startTransition(() => {
      setPending(next)
      router.push(routes[next])
    })
  }

  return (
    <nav className="m-tabbar" aria-label="Bereiche">
      <div className="m-tabbar-surface">
        <GlassTabs aria-label="Bereiche" size="lg" value={value} onValueChange={select} highlightClassName="m-glass-highlight"
          options={[
            { value: 'home', label: 'Übersicht', icon: <House aria-hidden="true" /> },
            { value: 'courses', label: 'Kurse', icon: <BookOpen aria-hidden="true" /> },
            { value: 'community', label: 'Community', icon: <Users aria-hidden="true" /> },
            { value: 'indicators', label: 'Indikatoren', icon: <SlidersHorizontal aria-hidden="true" /> },
          ]} />
      </div>
    </nav>
  )
}
