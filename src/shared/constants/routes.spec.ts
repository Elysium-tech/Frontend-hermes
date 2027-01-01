import { describe, expect, it } from 'vitest'
import { ROUTES } from './routes'

describe('ROUTES.server', () => {
  it('monta a URL canônica com slug e canal opcional', () => {
    expect(ROUTES.server('comunidade-hermes', 'ch-1')).toBe(
      '/servers/comunidade-hermes/ch-1',
    )
    expect(ROUTES.server('comunidade-hermes')).toBe('/servers/comunidade-hermes')
  })

  it('retorna /servers quando o identificador do servidor não é informado', () => {
    expect(ROUTES.server()).toBe('/servers')
    expect(ROUTES.server('', 'ch-1')).toBe('/servers')
  })
})
