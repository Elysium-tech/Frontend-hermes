import { MOTION, prefersReducedMotion } from './tokens'

export { MOTION, prefersReducedMotion }

export interface FlipAnimationOptions {
  durationMs?: number
  easing?: string
  opacityFrom?: number
}

/**
 * Anima um elemento a partir do retângulo anterior (FLIP) usando Web Animations
 * API e os tokens de movimento. Retorna null quando movimento é reduzido ou o
 * elemento não suporta `animate`.
 */
export function animateFlipFromRect(
  previous: DOMRect,
  element: HTMLElement,
  options: FlipAnimationOptions = {},
): Animation | null {
  if (prefersReducedMotion() || typeof element.animate !== 'function') return null
  const last = element.getBoundingClientRect()
  if (!last.width || !last.height) return null
  const translateX = previous.left - last.left
  const translateY = previous.top - last.top
  const scaleX = previous.width / last.width
  const scaleY = previous.height / last.height
  return element.animate(
    [
      {
        transformOrigin: 'top left',
        transform: `translate(${translateX}px, ${translateY}px) scale(${scaleX}, ${scaleY})`,
        opacity: options.opacityFrom ?? 0.85,
      },
      {
        transformOrigin: 'top left',
        transform: 'translate(0, 0) scale(1, 1)',
        opacity: 1,
      },
    ],
    {
      duration: options.durationMs ?? MOTION.durationSpatial,
      easing: options.easing ?? MOTION.easeOut,
    },
  )
}
