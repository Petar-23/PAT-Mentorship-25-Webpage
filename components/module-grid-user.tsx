'use client'

import { SquaresFour, ListBullets } from '@/components/mentorship/icons'
import { LearningSearch, ProgressFilter } from '@/components/mentorship/learning-search'
import { matchesLearningStatus, type LearningStatus } from '@/lib/mentorship-learning'
import { useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { ModuleCardUser } from './module-card-user'
import { GlassTabs } from '@/components/liquid-glass/glass-tabs'

type Props = {
  modules: Array<{
    id: string
    name: string
    description: string | null
    imageUrl: string | null
    chaptersCount: number
    totalDurationSeconds: number | null
  }>
  playlistName?: string
  playlistDescription?: string | null
  progressByModuleId: Record<
    string,
    { percent: number; completedLessons: number; totalLessons: number }
  >
}

export function ModuleGridUser({
  modules,
  playlistName,
  playlistDescription,
  progressByModuleId,
}: Props) {
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState<LearningStatus>('all')
  const [view, setView] = useState<'grid' | 'list'>('grid')
  const [selectedView, setSelectedView] = useState<'grid' | 'list'>('grid')
  const [presentCards, setPresentCards] = useState(true)
  const gridRef = useRef<HTMLDivElement>(null)
  const animationRef = useRef<Animation | null>(null)
  const requestedViewRef = useRef<'grid' | 'list'>('grid')
  const search = query.trim().toLocaleLowerCase('de')
  const filtered = Boolean(search) || status !== 'all'
  const visibleModules = modules.map((modul, index) => ({ modul, index })).filter(({ modul }) =>
    matchesLearningStatus(status, progressByModuleId[modul.id]) &&
    (!search || `${modul.name} ${modul.description ?? ''}`.toLocaleLowerCase('de').includes(search))
  )

  useEffect(() => () => {
    animationRef.current?.cancel()
    animationRef.current = null
  }, [])

  async function changeView(nextView: 'grid' | 'list') {
    if (nextView === requestedViewRef.current) return
    requestedViewRef.current = nextView
    setSelectedView(nextView)
    setPresentCards(false)

    const grid = gridRef.current
    const currentStyle = grid ? getComputedStyle(grid) : null
    const from = { opacity: currentStyle?.opacity ?? '1', transform: currentStyle?.transform ?? 'none' }
    animationRef.current?.cancel()
    animationRef.current = null

    if (!grid || !visibleModules.length || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setView(nextView)
      return
    }

    const leaving = grid.animate([from, { opacity: 0, transform: 'translateY(-4px)' }], {
      duration: 100, easing: 'cubic-bezier(.4,0,.6,1)', fill: 'forwards',
    })
    animationRef.current = leaving
    await leaving.finished.catch(() => null)
    if (animationRef.current !== leaving) return

    // Change the layout while invisible, before the browser starts revealing it.
    flushSync(() => setView(nextView))
    const entering = grid.animate([
      { opacity: 0, transform: 'translateY(4px)' },
      { opacity: 1, transform: 'none' },
    ], { duration: 200, easing: 'cubic-bezier(.22,.7,.2,1)', fill: 'both' })
    animationRef.current = entering
    leaving.cancel()
    await entering.finished.catch(() => null)
    if (animationRef.current === entering) {
      entering.cancel()
      animationRef.current = null
    }
  }

  return (
    <div className="m-page m-course-page">
      <div className="m-page-header">
        <div>
          <p className="m-eyebrow">Kurs</p>
          <h1 className="m-page-title">{playlistName || 'Module'}</h1>
          {playlistDescription?.trim() ? <p className="m-page-intro">{playlistDescription}</p> : null}
        </div>
      </div>
      <div className="m-modules-toolbar">
        <LearningSearch label="Module durchsuchen" placeholder="Modul finden…" value={query} onChange={value => {
          setPresentCards(false)
          setQuery(value)
        }} />
        <div className="m-view-options">
          <p aria-live="polite">{filtered ? `${visibleModules.length} Treffer` : `${modules.length} ${modules.length === 1 ? 'Modul' : 'Module'}`}</p>
          <GlassTabs aria-label="Modulansicht" size="lg" className="m-glass-view-control" highlightClassName="m-glass-highlight"
            value={selectedView} onValueChange={view => { void changeView(view) }}
            options={[
              { value: 'grid', label: '', icon: <SquaresFour aria-hidden="true" />, 'aria-label': 'Kachelansicht' },
              { value: 'list', label: '', icon: <ListBullets aria-hidden="true" />, 'aria-label': 'Listenansicht' },
            ]} />
        </div>
      </div>
      {modules.length > 1 && Object.keys(progressByModuleId).length > 0 ? <ProgressFilter value={status} onChange={value => {
        setPresentCards(false)
        setStatus(value)
      }} /> : null}
      <div ref={gridRef} className={visibleModules.length ? 'm-module-grid' : 'm-empty'} data-view={view} data-present={presentCards} role={visibleModules.length ? undefined : 'status'}>
        {visibleModules.length ? visibleModules.map(({ modul, index }) => (
          <ModuleCardUser key={modul.id} modul={modul} entranceOrder={index} courseName={playlistName ?? ''} progress={progressByModuleId[modul.id] ?? null} />
        )) : <>
          <h2>{filtered ? 'Keine passenden Module' : 'Hier geht es bald los.'}</h2>
          <p>{filtered ? 'Ändere die Suche oder den Filter.' : 'Die Module für diesen Kurs erscheinen hier, sobald sie bereit sind.'}</p>
          {filtered ? <button type="button" className="m-text-link mt-4" onClick={() => { setQuery(''); setStatus('all') }}>Alle Module anzeigen</button> : null}
        </>}
      </div>
    </div>
  )
}
