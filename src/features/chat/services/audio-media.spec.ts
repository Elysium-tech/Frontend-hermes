import { describe, expect, it } from 'vitest'
import { resolveMediaUrl } from '@/features/chat/services/audio-media'

describe('resolveMediaUrl', () => {
  it('prefixa caminhos relativos com a base da API e evita duplicação (/api/api)', () => {
    const first = resolveMediaUrl('/media/image/11111111-2222-3333-4444-555555555555.png')
    expect(first).toBe('/api/media/image/11111111-2222-3333-4444-555555555555.png')
    expect(resolveMediaUrl(first)).toBe(first)
  })

  it('preserva URLs absolutas, blob e data e trata valores vazios', () => {
    expect(resolveMediaUrl('https://cdn.example.com/a.png')).toBe(
      'https://cdn.example.com/a.png',
    )
    expect(resolveMediaUrl('blob:http://localhost:5173/123')).toBe(
      'blob:http://localhost:5173/123',
    )
    expect(resolveMediaUrl('data:image/png;base64,abc')).toBe('data:image/png;base64,abc')
    expect(resolveMediaUrl('')).toBe('')
    expect(resolveMediaUrl(null)).toBe('')
  })
})
