import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { clampDockOffset, loadDockPosition } from './useDraggableDock'

describe('useDraggableDock helpers', () => {
  const store = new Map<string, string>()

  beforeEach(() => {
    store.clear()
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => store.set(key, value),
      removeItem: (key: string) => store.delete(key),
      clear: () => store.clear(),
    })
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('mantém o dock dentro da viewport com margem de segurança', () => {
    // Dock de 360x220 ancorado em right: 16, bottom: 16 numa tela 1280x720 -> left=904, top=484
    const baseRect = { left: 904, top: 484, width: 360, height: 220 }
    const viewport = { width: 1280, height: 720 }

    expect(clampDockOffset({ x: -2000, y: -2000 }, baseRect, viewport, 16)).toEqual({
      x: -888,
      y: -468,
    })
    expect(clampDockOffset({ x: 500, y: 500 }, baseRect, viewport, 16)).toEqual({
      x: 0,
      y: 0,
    })
  })

  it('lê posição válida do localStorage e reseta quando corrompida', () => {
    localStorage.setItem('hermes:call:dock-pos', JSON.stringify({ x: -120, y: -80 }))
    expect(loadDockPosition()).toEqual({ x: -120, y: -80 })

    localStorage.setItem('hermes:call:dock-pos', '{json-invalido')
    expect(loadDockPosition()).toEqual({ x: 0, y: 0 })

    localStorage.setItem('hermes:call:dock-pos', JSON.stringify({ x: 'nope', y: null }))
    expect(loadDockPosition()).toEqual({ x: 0, y: 0 })
  })
})
