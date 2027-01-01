export const MOTION = {
  durationFast: 150,
  durationBase: 220,
  durationSlow: 320,
  durationSpatial: 420,
  easeOut: 'cubic-bezier(0.22, 1, 0.36, 1)',
  easeInOut: 'cubic-bezier(0.65, 0, 0.35, 1)',
  easeIn: 'cubic-bezier(0.4, 0, 1, 1)',
} as const

/** Centro de decisão para movimento reduzido no JS (CSS usa os tokens). */
export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}
