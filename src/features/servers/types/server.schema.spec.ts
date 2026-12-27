import { describe, expect, it } from 'vitest'
import { CreateChannelSchema, CreateGuildSchema, guildShort } from './server.schema'

describe('server.schema', () => {
  it('generates initials from multi-word server names', () => {
    expect(guildShort('Hermes Tech')).toBe('HT')
    expect(guildShort('Elysium')).toBe('E')
  })

  it('validates guild creation input', () => {
    expect(CreateGuildSchema.safeParse({ name: 'Meu Servidor', description: '' }).success).toBe(true)
    expect(CreateGuildSchema.safeParse({ name: 'A' }).success).toBe(false)
  })

  it('validates channel creation types', () => {
    expect(CreateChannelSchema.safeParse({ name: 'geral', type: 'TEXT' }).success).toBe(true)
    expect(CreateChannelSchema.safeParse({ name: 'voz', type: 'VOICE' }).success).toBe(true)
    expect(CreateChannelSchema.safeParse({ name: 'geral', type: 'VIDEO' }).success).toBe(false)
  })
})
