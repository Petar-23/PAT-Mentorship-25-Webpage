'use client'

import Image from 'next/image'
import { createContext, useContext, useRef, useState, type ReactNode } from 'react'
import { SLIDE_ALT, SLIDE_SRC } from '@/components/landing-v3/content'
import { LessonExample } from './lesson-example'

const dialogId = 'lektion-einblick'
const OpenPreview = createContext<((example: boolean) => boolean) | null>(null)

export function LessonPreviewLink({ className, children, example = false }: { className: string; children: ReactNode; example?: boolean }) {
  const open = useContext(OpenPreview)
  return (
    <a className={className} href={SLIDE_SRC} aria-haspopup="dialog" aria-controls={dialogId} onClick={(event) => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return
      if (open?.(example)) event.preventDefault()
    }}>
      {children}
    </a>
  )
}

function OriginalSlide({ onBack }: { onBack?: () => void }) {
  const [zoom, setZoom] = useState(false)
  const chart = useRef<HTMLDivElement>(null)
  function toggleZoom() {
    setZoom(!zoom)
    if (!zoom) {
      // Auf schmalen Displays direkt den markierten Rücklauf zeigen.
      requestAnimationFrame(() => {
        const el = chart.current
        if (!el) return
        el.scrollLeft = el.scrollWidth * 0.62 - el.clientWidth / 2
        el.scrollTop = (el.scrollHeight - el.clientHeight) / 2
        el.focus({ preventScroll: true })
      })
    }
  }

  return <>
    <div ref={chart} className="preview-chart" data-zoom={zoom} tabIndex={zoom ? 0 : undefined} role="region" aria-label="Chart aus Lektion 1">
      <Image unoptimized src={SLIDE_SRC} alt={SLIDE_ALT} width={1200} height={676} />
    </div>
    <div className="preview-caption">
      <p>Die grüne Fläche markiert die Fair Value Gap. Erst die nächste Kerze um 10:30 Uhr New Yorker Zeit läuft in diesen Bereich zurück.</p>
      <button type="button" onClick={toggleZoom}>{zoom ? 'Ganze Folie' : 'Vergrößern'}</button>
      {onBack ? <button type="button" onClick={onBack}>Zurück zum Beispiel</button> : null}
    </div>
  </>
}

/** Beide Einstiege teilen einen Dialog. Die volle Folie lädt nur beim Öffnen, der Link funktioniert auch ohne JS. */
export function LessonPreview({ children }: { children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const close = useRef<HTMLButtonElement>(null)
  const [entry, setEntry] = useState<'example' | 'slide' | null>(null)
  const [showSlide, setShowSlide] = useState(false)

  function open(example: boolean) {
    if (!dialog.current?.showModal) return false
    setEntry(example ? 'example' : 'slide')
    setShowSlide(!example)
    dialog.current.showModal()
    return true
  }

  function switchView(slide: boolean) {
    setShowSlide(slide)
    if (dialog.current) dialog.current.scrollTop = 0
    close.current?.focus({ preventScroll: true })
  }

  return (
    <OpenPreview.Provider value={open}>
      {children}
      <dialog
        ref={dialog}
        className="lesson-preview"
        data-view={showSlide ? 'slide' : 'example'}
        id={dialogId}
        aria-labelledby="preview-title"
        onClose={() => setEntry(null)}
        onClick={(event) => { if (event.target === event.currentTarget) event.currentTarget.close() }}
      >
        <div>
          <div className="preview-head">
            <h2 id="preview-title">Modell-Serie · Lektion 1</h2>
            <button type="button" ref={close} aria-label="Vorschau schließen" onClick={() => dialog.current?.close()}>
              <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true">
                <path d="M5 5l14 14M19 5L5 19" />
              </svg>
            </button>
          </div>
          {entry === 'example' ? <div hidden={showSlide}><LessonExample onSlide={() => switchView(true)} /></div> : null}
          {entry && showSlide ? <OriginalSlide onBack={entry === 'example' ? () => switchView(false) : undefined} /> : null}
        </div>
      </dialog>
    </OpenPreview.Provider>
  )
}
