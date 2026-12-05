'use client'

import { Sun, Moon, SidebarSimple } from '@/components/mentorship/icons'
import { createContext, useContext, useEffect, useRef, useState, type Dispatch, type ReactNode, type SetStateAction } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { UserButton, useUser } from '@clerk/nextjs'
import { Cookie } from '@phosphor-icons/react/dist/ssr/Cookie'
import { openCookieSettings } from '@/lib/cookie-consent-client'
import { GlassButton } from '@/components/liquid-glass/glass-button'
import { usePathname, useRouter } from 'next/navigation'
import { MentorshipTabBar } from '@/components/mentorship/tab-bar'

export type MentorshipTheme = 'light' | 'dark'
const ThemeContext = createContext<MentorshipTheme>('light')
export const useMentorshipTheme = () => useContext(ThemeContext)
const NavigationContext = createContext(true)
export const useMentorshipNavigation = () => useContext(NavigationContext)
const MobileNavigationContext = createContext<{
  open: boolean
  setOpen: Dispatch<SetStateAction<boolean>>
  container: HTMLDivElement | null
} | null>(null)
export function useMentorshipMobileNavigation() {
  const navigation = useContext(MobileNavigationContext)
  if (!navigation) throw new Error('Mobile navigation requires MentorshipShell')
  return navigation
}

export function MentorshipShell({ children, headerNavigation, headerStatus, initialTheme = 'light', className = '' }: {
  children: ReactNode
  headerNavigation?: ReactNode
  headerStatus?: ReactNode
  initialTheme?: MentorshipTheme
  className?: string
}) {
  const [theme, setTheme] = useState(initialTheme)
  const [navigationOpen, setNavigationOpen] = useState(true)
  const [mobileNavigationOpen, setMobileNavigationOpen] = useState(false)
  const [navigationContainer, setNavigationContainer] = useState<HTMLDivElement | null>(null)
  const { user } = useUser()
  const pathname = usePathname() ?? ''
  // Lektionen brauchen die volle Höhe für Video und Steuerung: dort bleibt das Menü in der Kopfzeile.
  const showTabBar = !pathname.startsWith('/mentorship/modul/')
  const router = useRouter()
  const previousPath = useRef(pathname)
  useEffect(() => {
    // Die Tab-Leiste lädt ihre Seiten vor. Nach einer Lektion hat sich der Fortschritt geändert:
    // dann die vorgeladenen Seiten verwerfen, damit Übersicht und Kurse den neuen Stand zeigen.
    if (previousPath.current.startsWith('/mentorship/modul/') && !pathname.startsWith('/mentorship/modul/')) router.refresh()
    previousPath.current = pathname
  }, [pathname, router])
  const isAdmin = user?.organizationMemberships?.some(membership => membership.role === 'org:admin')

  useEffect(() => {
    const desktop = window.matchMedia('(min-width: 1280px)')
    const closeMobileNavigation = () => { if (desktop.matches) setMobileNavigationOpen(false) }
    desktop.addEventListener('change', closeMobileNavigation)
    return () => desktop.removeEventListener('change', closeMobileNavigation)
  }, [])

  useEffect(() => {
    // Das Menü liegt jetzt über der Seite: Glas-Knöpfe darunter haben es in ihrem Bild der Seite.
    // Nach dem Öffnen und Schließen also neu messen lassen, sonst bleibt ein Rest vom Menü im Glas.
    const remeasure = () => document.querySelectorAll('.m-app [data-glass-host]').forEach(host => host.dispatchEvent(new Event('glass-measure')))
    const timers = [80, 480, 900].map(delay => window.setTimeout(remeasure, delay))
    return () => timers.forEach(timer => window.clearTimeout(timer))
  }, [mobileNavigationOpen])

  function changeTheme(next: MentorshipTheme) {
    setTheme(next)
    // This preference is also read by the layout: the first paint already has the chosen theme.
    try {
      document.cookie = `pat-mentorship-theme=${next}; Path=/; Max-Age=31536000; SameSite=Lax`
    } catch {
      // The switch still works if this browser does not allow preference cookies.
    }
  }

  return (
    <ThemeContext.Provider value={theme}>
      <NavigationContext.Provider value={navigationOpen}>
      <MobileNavigationContext.Provider value={{ open: mobileNavigationOpen, setOpen: setMobileNavigationOpen, container: navigationContainer }}>
      <div className={`mentorship-typography m-app ${theme === 'dark' ? 'dark' : ''} ${className}`} data-theme={theme} data-sidebar={navigationOpen ? 'open' : 'closed'} data-mobile-navigation={mobileNavigationOpen ? 'open' : 'closed'} data-tabbar={showTabBar ? 'visible' : 'hidden'}>
        <div className="m-mobile-navigation-host" ref={setNavigationContainer} />
        <div className="m-app-frame">
        <header className="m-topbar">
          <div className="m-topbar-leading">
            <GlassButton className="m-glass-icon m-sidebar-toggle"
              aria-label={navigationOpen ? 'Navigation ausblenden' : 'Navigation einblenden'}
              title={navigationOpen ? 'Navigation ausblenden' : 'Navigation einblenden'}
              aria-expanded={navigationOpen} aria-controls="mentorship-desktop-navigation"
              onClick={() => setNavigationOpen(open => !open)} icon={<SidebarSimple aria-hidden="true" />} />
            <div className="m-header-menu">{headerNavigation}</div>
            <Link href="/mentorship" className="m-brand" aria-label="PAT Mentorship – Übersicht">
              <Image src="/images/hero/PAT-logo.png" alt="" width={32} height={32} className="m-brand-logo" sizes="32px" />
              <span className="m-brand-name">Mentorship</span>
            </Link>
          </div>
          <div className="m-topbar-actions">
            {headerStatus}
            {isAdmin ? <GlassButton asChild className="m-glass-admin"><Link href="/owner" prefetch={false}>Verwaltung</Link></GlassButton> : null}
            <GlassButton className="m-glass-icon" aria-label={theme === 'dark' ? 'Helle Darstellung' : 'Dunkle Darstellung'}
              title={theme === 'dark' ? 'Helle Darstellung' : 'Dunkle Darstellung'}
              onClick={() => changeTheme(theme === 'dark' ? 'light' : 'dark')}
              icon={<span className="m-appearance-symbol" aria-hidden="true"><Sun className="m-theme-sun" /><Moon className="m-theme-moon" /></span>} />
            <UserButton afterSignOutUrl="/" appearance={{
              elements: { avatarBox: 'h-8 w-8', userButtonTrigger: 'h-11 w-11 justify-center' },
              variables: { colorBackground: theme === 'dark' ? '#3d3d3a' : '#ffffff', colorText: theme === 'dark' ? '#faf9f5' : '#141413', colorPrimary: theme === 'dark' ? '#faf9f5' : '#141413' },
            }}>
              {/* Art. 7 Abs. 3 DSGVO: Der Root-Footer mit "Cookie-Einstellungen" ist hier ausgeblendet, also Widerruf über das Profilmenü. */}
              <UserButton.MenuItems>
                <UserButton.Action label="Cookie-Einstellungen" labelIcon={<Cookie size={16} weight="bold" aria-hidden="true" />} onClick={openCookieSettings} />
              </UserButton.MenuItems>
            </UserButton>
          </div>
        </header>
        <div className="m-app-content">{children}</div>
        </div>
        {showTabBar ? <MentorshipTabBar /> : null}
      </div>
      </MobileNavigationContext.Provider>
      </NavigationContext.Provider>
    </ThemeContext.Provider>
  )
}
