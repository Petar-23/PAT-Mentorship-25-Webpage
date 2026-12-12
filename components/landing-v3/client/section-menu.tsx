'use client'

import { useEffect, useRef } from 'react'

type Props = {
  label: string
  links: ReadonlyArray<{ href: string; label: string }>
}

/** Native Links bleiben auch vor dem Laden des JavaScripts nutzbar. */
export function SectionMenu({ label, links }: Props) {
  const menu = useRef<HTMLDetailsElement>(null)

  useEffect(() => {
    const element = menu.current
    if (!element) return
    const desktop = window.matchMedia('(min-width: 1101px)')
    const close = () => { element.open = false }
    const outside = (event: Event) => {
      if (element.open && event.target instanceof Node && !element.contains(event.target)) close()
    }
    const escape = (event: KeyboardEvent) => {
      if (!element.open || event.key !== 'Escape') return
      close()
      element.querySelector('summary')?.focus({ preventScroll: true })
    }
    document.addEventListener('keydown', escape)
    document.addEventListener('pointerdown', outside)
    document.addEventListener('focusin', outside)
    desktop.addEventListener('change', close)
    window.addEventListener('hashchange', close)
    return () => {
      document.removeEventListener('keydown', escape)
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('focusin', outside)
      desktop.removeEventListener('change', close)
      window.removeEventListener('hashchange', close)
    }
  }, [])

  return (
    <details className="section-menu" ref={menu}>
      <summary aria-label="Menü">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
          <path d="M3 8h18M3 16h18" />
          <path d="M5 5l14 14M19 5L5 19" />
        </svg>
      </summary>
      <nav aria-label={label}>
        {links.map(({ href, label }) => (
          <a key={href} href={href} onClick={() => { if (menu.current) menu.current.open = false }}>
            {label} <span aria-hidden="true">↘</span>
          </a>
        ))}
      </nav>
    </details>
  )
}
