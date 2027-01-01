import { afterEach, describe, expect, it, vi } from 'vitest'
import { MOTION, prefersReducedMotion } from './tokens'
import { animateFlipFromRect } from './index'

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('motion tokens/helpers', () => {
  it('expõe a escala canônica de duração e easing', () => {
    expect(MOTION).toMatchObject({
      durationFast: 150,
      durationBase: 220,
      durationSlow: 320,
      durationSpatial: 420,
      easeOut: 'cubic-bezier(0.22, 1, 0.36, 1)',
    })
  })

  it('detecta prefers-reduced-motion', () => {
    vi.stubGlobal('window', {
      matchMedia: vi.fn(() => ({ matches: true })),
    })
    expect(prefersReducedMotion()).toBe(true)
    vi.stubGlobal('window', {
      matchMedia: vi.fn(() => ({ matches: false })),
    })
    expect(prefersReducedMotion()).toBe(false)
  })

  it('não anima FLIP quando movimento é reduzido', () => {
    vi.stubGlobal('window', { matchMedia: () => ({ matches: true }) })
    const animate = vi.fn()
    const el = { animate, getBoundingClientRect: () => ({ left: 0, top: 0, width: 10, height: 10 }) }
    const prev = { left: 0, top: 0, width: 10, height: 10 } as DOMRect
    expect(animateFlipFromRect(prev, el as unknown as HTMLElement)).toBeNull()
    expect(animate).not.toHaveBeenCalled()
  })

  it('anima FLIP com duração/easing padrão quando permitido', () => {
    vi.stubGlobal('window', { matchMedia: () => ({ matches: false }) })
    const animate = vi.fn(() => ({}) as Animation)
    const el = {
      animate,
      getBoundingClientRect: () => ({ left: 100, top: 100, width: 200, height: 200 }),
    }
    const prev = { left: 10, top: 20, width: 50, height: 50 } as DOMRect
    animateFlipFromRect(prev, el as unknown as HTMLElement)
    expect(animate).toHaveBeenCalledWith(
      expect.any(Array),
      expect.objectContaining({ duration: MOTION.durationSpatial, easing: MOTION.easeOut }),
    )
  })
})
