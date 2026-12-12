'use client'

import { shouldConserveResources } from '@/lib/device-resources'

// Only opt in after the browser can report network and device preferences.
// The grid already reserves the space, so the cover cannot move the controls.
function enableArtwork(element: HTMLDivElement | null) {
  if (element && !shouldConserveResources()) element.dataset.artwork = 'true'
}

export function LearningArtwork() {
  return <div ref={enableArtwork} className="m-resume-art" aria-hidden="true" />
}
