'use client'

import { useSyncExternalStore } from 'react'
import { canRenderGlass, getGlassContext, staticControlsQuery } from './glass-capabilities'

// Keep the renderer, shaders and DOM snapshot code out of the first render.
// One subscription per page, independent of how many buttons are mounted.
type Effects = Pick<typeof import('./glass-layer'), 'GlassLayer' | 'GlassSwap'> & Pick<typeof import('./glass-lens'), 'GlassLens'>
let effects: Effects | null = null
let stop: (() => void) | undefined
const listeners = new Set<() => void>()

function update(next: Effects | null) {
  if (effects === next) return
  effects = next
  listeners.forEach(listener => listener())
}

function watch() {
  const preference = window.matchMedia(staticControlsQuery)
  let cancelled = false
  let cancelIdle: (() => void) | undefined
  const load = async () => {
    try {
      if (cancelled || !getGlassContext()) return
      const [layer, lens, engine] = await Promise.all([import('./glass-layer'), import('./glass-lens'), import('./engine')])
      if (cancelled || !canRenderGlass()) return
      const renderer = await engine.prepareGlassEngine()
      if (cancelled || !renderer || !canRenderGlass()) return
      update({ GlassLayer: layer.GlassLayer, GlassSwap: layer.GlassSwap, GlassLens: lens.GlassLens })
    } catch {
      // Offline chunk load or unavailable graphics context. The original controls remain in place.
    }
  }
  const schedule = () => {
    cancelIdle?.()
    if (!canRenderGlass()) return update(null)
    if (effects) return
    if (typeof window.requestIdleCallback === 'function') {
      const request = window.requestIdleCallback(load, { timeout: 1800 })
      cancelIdle = () => window.cancelIdleCallback(request)
    } else {
      const request = window.setTimeout(load, 350)
      cancelIdle = () => window.clearTimeout(request)
    }
  }
  schedule()
  preference.addEventListener('change', schedule)
  return () => {
    cancelled = true
    cancelIdle?.()
    preference.removeEventListener('change', schedule)
    effects = null
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  if (listeners.size === 1) stop = watch()
  return () => {
    listeners.delete(listener)
    if (!listeners.size) stop?.()
  }
}

export function useOptionalGlass() {
  return useSyncExternalStore(subscribe, () => effects, () => null)
}
