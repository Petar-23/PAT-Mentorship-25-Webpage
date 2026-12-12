'use client'

import { shouldConserveResources } from '@/lib/device-resources'
import type { LearningMotif } from '@/lib/mentorship-learning'

// Only opt in after the browser can report network and device preferences.
// The grid already reserves the space, so the cover cannot move the controls.
function enableArtwork(element: HTMLDivElement | null) {
  if (element && !shouldConserveResources()) element.dataset.artwork = 'true'
}

export function LearningArtwork({ motif }: { motif: LearningMotif }) {
  return <div ref={enableArtwork} className="m-resume-art" data-motif={motif} aria-hidden="true" />
}
