'use client'

// Prototyp: die Mentorship-Übersicht mit Liquid-Glass-Bedienelementen.
// Glas nur für Bedienelemente (Kopfzeile, Buttons, Tabs, Suche, Tab-Leiste, Dialog),
// die Inhalte bleiben im PAT-Look (mentorship.css). Beispieldaten, kein Login, keine API.

import { useState, type ReactNode } from 'react'
import Image from 'next/image'
import {
  ArrowRight, BookOpen, CalendarDots, ChartLineUp, Check, CreditCard, House, MagnifyingGlass, Moon,
  Play, SidebarSimple, SlidersHorizontal, Stack, Strategy, Sun, UserCircle, Users, List,
} from '@/components/mentorship/icons'
import { Progress } from '@/components/ui/progress'
import { GlassButton, GlassCard, GlassTabs } from '@/components/liquid-glass'
import { GlassSearch, type GlassSearchLayer } from '@/components/liquid-glass/glass-search'
import {
  GlassDialog, GlassDialogClose, GlassDialogContent, GlassDialogDescription, GlassDialogFooter, GlassDialogTitle,
} from '@/components/liquid-glass/glass-dialog'

type Theme = 'light' | 'dark'

const courses = [
  { id: 'core', name: 'PAT Core', icon: BookOpen, modules: 8, total: 64, done: 41 },
  { id: 'advanced', name: 'Advanced Content', icon: Stack, modules: 6, total: 38, done: 9 },
  { id: 'modell', name: 'Modell-Serie', icon: Strategy, modules: 4, total: 22, done: 22 },
  { id: 'daily', name: 'Daily Reviews', icon: ChartLineUp, modules: 12, total: 140, done: 0 },
  { id: 'weekly', name: 'Weekly Reviews', icon: CalendarDots, modules: 10, total: 48, done: 12 },
]

const latest = [
  { id: 'l1', title: 'Weekly Review KW 49: NQ Displacement nach CPI', meta: 'Weekly Reviews · Dezember', date: '4. Dez. 2026', done: false },
  { id: 'l2', title: 'Daily Review: Liquidity Raid in der London Session', meta: 'Daily Reviews · Dezember', date: '3. Dez. 2026', done: true },
  { id: 'l3', title: 'Fair Value Gaps im Kontext der Dealing Range', meta: 'Advanced Content · Modul 3', date: '1. Dez. 2026', done: false },
  { id: 'l4', title: 'Modell 4: Einstieg nach dem Market Structure Shift', meta: 'Modell-Serie · Modul 4', date: '28. Nov. 2026', done: true },
]

const searchLayers: GlassSearchLayer[] = [
  {
    value: 'lessons', label: 'Lektionen', icon: <Play aria-hidden="true" />,
    items: latest.map(item => ({ value: item.id, label: item.title, description: item.meta })),
  },
  {
    value: 'courses', label: 'Kurse', icon: <BookOpen aria-hidden="true" />,
    items: courses.map(course => ({ value: course.id, label: course.name, description: `${course.modules} Module` })),
  },
  {
    value: 'tools', label: 'Werkzeuge', icon: <SlidersHorizontal aria-hidden="true" />,
    items: [{ value: 'indicators', label: 'Indikatoren' }, { value: 'discord', label: 'Community' }],
  },
]

type Filter = 'all' | 'open' | 'done'
type Tab = 'home' | 'courses' | 'community' | 'tools'

function Sidebar() {
  return (
    <aside className="m-sidebar" aria-label="Mentorship-Navigation">
      <nav className="m-nav">
        <a href="#" className="m-nav-link m-nav-home" aria-current="page"><House aria-hidden="true" /><span>Übersicht</span></a>
        <p className="m-nav-label">Inhalte</p>
        <div className="m-nav-items">
          <a href="#" className="m-nav-link"><Users aria-hidden="true" /><span>Community</span></a>
          <a href="#" className="m-nav-link"><SlidersHorizontal aria-hidden="true" /><span>Indikatoren</span></a>
          {courses.map(({ id, name, icon: Icon }) => <a key={id} href="#" className="m-nav-link"><Icon aria-hidden="true" /><span>{name}</span></a>)}
        </div>
      </nav>
      <div className="m-sidebar-footer">
        <a href="#" className="m-nav-link"><CreditCard aria-hidden="true" /><span>Mitgliedschaft</span></a>
        <a href="#" className="m-nav-link"><UserCircle aria-hidden="true" /><span>Mein Konto</span></a>
      </div>
    </aside>
  )
}

function ResumeCard() {
  return (
    <section className="m-resume" aria-labelledby="resume-heading">
      <div className="m-resume-copy">
        <p className="m-resume-label"><Play aria-hidden="true" />Zuletzt geöffnet</p>
        <h2 id="resume-heading">Order Blocks und die Rolle der Premium-Zone</h2>
        <p className="m-resume-meta">PAT Core · Modul 5 · Lektion 4 von 9 · 18 Min.</p>
        <div className="m-resume-progress">
          <Progress value={44} aria-label="Fortschritt im Modul" />
          <p>4 von 9 Lektionen abgeschlossen</p>
        </div>
        <div className="m-resume-actions g-resume-actions">
          {/* Getöntes Glas: nimmt die PAT-Akzentfarbe aus seiner eigenen Hintergrundfarbe. */}
          <GlassButton material="tinted" size="lg" icon={<ArrowRight aria-hidden="true" />} className="g-accent">Weiterlernen</GlassButton>
          <GlassButton size="lg">Modulübersicht</GlassButton>
        </div>
      </div>
      <div className="m-resume-art" aria-hidden="true">
        <Image src="/images/mentorship/market-focus.webp" alt="" fill sizes="360px" />
        {/* Klares Glas über dem Bild: hier sieht man die Lichtbrechung am deutlichsten. */}
        <div className="g-art-play">
          <GlassButton size="xl" aria-label="Lektion abspielen" tabIndex={-1} icon={<Play aria-hidden="true" />} />
        </div>
      </div>
    </section>
  )
}

function Courses({ filter, setFilter }: { filter: Filter; setFilter: (next: Filter) => void }) {
  const visible = courses.filter(course => filter === 'all' ? true : filter === 'done' ? course.done === course.total : course.done !== course.total)
  return (
    <section aria-labelledby="courses-heading">
      <div className="m-section-heading g-section-heading">
        <h2 id="courses-heading">Kurse</h2>
        <GlassTabs aria-label="Kurse filtern" size="sm" value={filter} onValueChange={setFilter}
          highlightClassName="g-tab-highlight"
          options={[{ value: 'all', label: 'Alle' }, { value: 'open', label: 'Offen' }, { value: 'done', label: 'Fertig' }]} />
      </div>
      {visible.map(course => {
        const completed = course.done === course.total
        const percent = Math.round((course.done / course.total) * 100)
        return (
          <a key={course.id} href="#" className="m-content-row" data-completed={completed}>
            <div>
              <h3>{completed ? <Check aria-hidden="true" /> : null}{course.name}</h3>
              <p>{completed ? 'Abgeschlossen' : `${course.done} von ${course.total} Lektionen abgeschlossen`} · {course.modules} Module</p>
              {!completed ? <div className="m-course-progress"><Progress value={percent} aria-label={`Fortschritt im Kurs ${course.name}`} /></div> : null}
            </div>
          </a>
        )
      })}
    </section>
  )
}

function Latest() {
  return (
    <section aria-labelledby="latest-heading">
      <div className="m-section-heading"><h2 id="latest-heading">Neue Lektionen</h2><span>Hinzugefügt</span></div>
      {latest.map(item => (
        <a key={item.id} href="#" className="m-content-row" data-completed={item.done}>
          <div>
            <h3>{item.done ? <Check aria-hidden="true" /> : null}{item.title}</h3>
            <p>{[item.done ? 'Abgeschlossen' : null, item.meta].filter(Boolean).join(' · ')}</p>
          </div>
          <time>{item.date}</time>
        </a>
      ))}
    </section>
  )
}

function AccountDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <GlassDialog open={open} onOpenChange={onOpenChange}>
      <GlassDialogContent className="g-dialog">
        <GlassDialogTitle className="g-dialog-title">Dein Konto</GlassDialogTitle>
        <GlassDialogDescription className="g-dialog-text">
          Mitgliedschaft aktiv seit März 2025. Verwalte Zahlung, Darstellung und Cookies an einer Stelle.
        </GlassDialogDescription>
        <div className="g-dialog-rows">
          <button type="button"><CreditCard aria-hidden="true" />Mitgliedschaft verwalten</button>
          <button type="button"><UserCircle aria-hidden="true" />Profil bearbeiten</button>
        </div>
        <GlassDialogFooter>
          <GlassDialogClose>Schließen</GlassDialogClose>
          <GlassDialogClose variant="solid">Abmelden</GlassDialogClose>
        </GlassDialogFooter>
      </GlassDialogContent>
    </GlassDialog>
  )
}

function IconGlass({ label, children, onClick, className = '' }: { label: string; children: ReactNode; onClick?: () => void; className?: string }) {
  return <GlassButton size="md" aria-label={label} title={label} onClick={onClick} className={`g-icon ${className}`} icon={children} />
}

export function GlassMentorshipPreview({ initialTheme = 'light', openDialog = false, className = '' }: {
  initialTheme?: Theme
  openDialog?: boolean
  className?: string
}) {
  const [theme, setTheme] = useState<Theme>(initialTheme)
  const [sidebar, setSidebar] = useState(true)
  const [filter, setFilter] = useState<Filter>('all')
  const [tab, setTab] = useState<Tab>('home')
  const [account, setAccount] = useState(openDialog)

  return (
    <div className={`mentorship-typography m-app g-app ${theme === 'dark' ? 'dark' : ''} ${className}`} data-theme={theme} data-sidebar={sidebar ? 'open' : 'closed'}>
      <div className="m-app-frame">
        <header className="m-topbar g-topbar">
          <div className="m-topbar-leading">
            <IconGlass label={sidebar ? 'Navigation ausblenden' : 'Navigation einblenden'} onClick={() => setSidebar(open => !open)} className="g-desktop-only">
              <SidebarSimple aria-hidden="true" />
            </IconGlass>
            <IconGlass label="Navigation öffnen" className="g-mobile-only"><List aria-hidden="true" /></IconGlass>
            <a href="#" className="m-brand" aria-label="PAT Mentorship – Übersicht">
              <Image src="/images/hero/PAT-logo.png" alt="" width={32} height={32} className="m-brand-logo" sizes="32px" />
              <span className="m-brand-name">Mentorship</span>
            </a>
          </div>
          <div className="g-search g-desktop-only">
            <GlassSearch label="Mentorship durchsuchen" placeholder="Lektionen, Kurse, Werkzeuge" layers={searchLayers} className="w-full" />
          </div>
          <div className="m-topbar-actions">
            <GlassButton size="md" className="g-desktop-only g-admin">Verwaltung</GlassButton>
            <IconGlass label="Suchen" className="g-mobile-only"><MagnifyingGlass aria-hidden="true" /></IconGlass>
            <IconGlass label={theme === 'dark' ? 'Helle Darstellung' : 'Dunkle Darstellung'} onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>
              {theme === 'dark' ? <Sun aria-hidden="true" /> : <Moon aria-hidden="true" />}
            </IconGlass>
            <GlassButton size="md" aria-label="Konto" title="Konto" className="g-icon g-avatar" onClick={() => setAccount(true)}>PM</GlassButton>
          </div>
        </header>
        <div className="m-app-content">
          <div className="m-workspace">
            <div className="m-desktop-sidebar hidden xl:block"><Sidebar /></div>
            <div className="m-page-scroll g-page-scroll">
              <div className="m-page">
                <div className="m-page-header"><div>
                  <p className="m-eyebrow">Übersicht</p>
                  <h1 className="m-page-title">Schön, dass du da bist, Petar.</h1>
                </div></div>
                <ResumeCard />
                <div className="m-home-columns">
                  <Courses filter={filter} setFilter={setFilter} />
                  <Latest />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
      {/* Mobil: schwebende Tab-Leiste wie in der iOS-App. Der Inhalt scrollt sichtbar darunter durch. */}
      <nav className="g-tabbar" aria-label="Bereiche">
        <GlassCard className="g-tabbar-card rounded-full">
        <GlassTabs aria-label="Bereiche" size="lg" value={tab} onValueChange={setTab} highlightClassName="g-tab-highlight"
          options={[
            { value: 'home', label: 'Übersicht', icon: <House aria-hidden="true" /> },
            { value: 'courses', label: 'Kurse', icon: <BookOpen aria-hidden="true" /> },
            { value: 'community', label: 'Community', icon: <Users aria-hidden="true" /> },
            { value: 'tools', label: 'Tools', icon: <SlidersHorizontal aria-hidden="true" /> },
          ]} />
        </GlassCard>
      </nav>
      <AccountDialog open={account} onOpenChange={setAccount} />
    </div>
  )
}
