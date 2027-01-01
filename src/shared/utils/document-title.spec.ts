import { describe, expect, it } from 'vitest'
import { formatDocumentTitle } from './document-title'

describe('formatDocumentTitle', () => {
  it('monta Hermes | canal | servidor sem notificações', () => {
    expect(formatDocumentTitle({ unreadCount: 0, channelName: 'geral', guildName: 'Elysium' })).toBe(
      'Hermes | geral | Elysium',
    )
  })

  it('prefixa contagem entre parênteses quando há não lidas', () => {
    expect(formatDocumentTitle({ unreadCount: 3, channelName: 'geral', guildName: 'Elysium' })).toBe(
      '(3) Hermes | geral | Elysium',
    )
  })

  it('limita a contagem a 99+', () => {
    expect(formatDocumentTitle({ unreadCount: 99, channelName: 'geral', guildName: 'Elysium' })).toBe(
      '(99) Hermes | geral | Elysium',
    )
    expect(
      formatDocumentTitle({ unreadCount: 120, channelName: 'geral', guildName: 'Elysium' }),
    ).toBe('(99+) Hermes | geral | Elysium')
  })

  it('omite canal/servidor ausentes e ignora contagem negativa', () => {
    expect(formatDocumentTitle({ unreadCount: -2 })).toBe('Hermes')
    expect(formatDocumentTitle({ unreadCount: 2, guildName: 'Elysium' })).toBe('(2) Hermes | Elysium')
  })
})
