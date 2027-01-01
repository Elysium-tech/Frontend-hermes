import { beforeEach, describe, expect, it, vi } from 'vitest'

const { getMock } = vi.hoisted(() => ({
  getMock: vi.fn(),
}))

vi.mock('@/services/api', () => ({
  api: {
    get: getMock,
  },
}))

import {
  clearLinkPreviewCache,
  extractFirstUrl,
  fetchLinkPreview,
} from './link-preview.api'

describe('link-preview.api (Item 4)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    clearLinkPreviewCache()
  })

  it('extractFirstUrl extrai a primeira URL válida de texto multilinha', () => {
    expect(extractFirstUrl('sem links aqui')).toBeNull()
    expect(extractFirstUrl('olhe www.example.com/docs e https://outro.dev')).toBe(
      'https://www.example.com/docs',
    )
    expect(extractFirstUrl('linha 1\nconfira https://hermes.elysiummcz.qd.je!')).toBe(
      'https://hermes.elysiummcz.qd.je',
    )
  })

  it('cacheia previews por URL e deduplica chamadas concorrentes', async () => {
    getMock.mockResolvedValue({
      data: {
        success: true,
        status: 200,
        message: 'ok',
        body: {
          url: 'https://example.com',
          domain: 'example.com',
          title: 'Example Domain',
          description: 'Descrição',
          image: 'https://example.com/og.png',
          siteName: 'Example',
          favicon: 'https://example.com/favicon.ico',
        },
      },
    })

    const [a, b] = await Promise.all([
      fetchLinkPreview('https://example.com'),
      fetchLinkPreview('https://example.com'),
    ])

    expect(a?.title).toBe('Example Domain')
    expect(b).toEqual(a)
    expect(getMock).toHaveBeenCalledTimes(1)

    const c = await fetchLinkPreview('https://example.com')
    expect(c).toEqual(a)
    expect(getMock).toHaveBeenCalledTimes(1)
  })

  it('faz fallback silencioso para null quando a API falha', async () => {
    getMock.mockRejectedValueOnce(new Error('Network error'))

    const result = await fetchLinkPreview('https://broken.example')
    expect(result).toBeNull()

    // Erro também é cacheado para não refazer requisição a cada render
    const second = await fetchLinkPreview('https://broken.example')
    expect(second).toBeNull()
    expect(getMock).toHaveBeenCalledTimes(1)
  })
})
