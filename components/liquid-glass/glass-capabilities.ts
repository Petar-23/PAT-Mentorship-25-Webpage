import { shouldConserveResources } from '@/lib/device-resources'

/** Glass is a visual enhancement. Keep every control usable with its ordinary CSS. */
export const staticControlsQuery = [
  '(max-width: 639px)',
  '(prefers-reduced-motion: reduce)',
  '(prefers-reduced-transparency: reduce)',
  '(prefers-contrast: more)',
  '(forced-colors: active)',
].join(', ')

export function canRenderGlass() {
  if (typeof window === 'undefined' || !window.WebGL2RenderingContext ||
      !window.ResizeObserver || !window.IntersectionObserver) return false
  return !shouldConserveResources() && !window.matchMedia(staticControlsQuery).matches
}

let context: WebGL2RenderingContext | null | undefined

/** Reuse the capability check's canvas. WebGL2 alone can still be software-rendered.
 * The first glass frame blocked the UI for seconds on the tested non-parallel backend.
 * Leave the CSS controls in place there, without fetching or compiling the shaders. */
export function getGlassContext(): WebGL2RenderingContext | null {
  if (!canRenderGlass()) return null
  if (context?.isContextLost()) context = undefined
  if (context !== undefined) return context
  try {
    const gl = document.createElement('canvas').getContext('webgl2', {
      alpha: true, premultipliedAlpha: true, antialias: false,
      powerPreference: 'low-power', failIfMajorPerformanceCaveat: true,
    })
    context = gl?.getExtension('KHR_parallel_shader_compile') ? gl : null
  } catch {
    context = null
  }
  return context
}
