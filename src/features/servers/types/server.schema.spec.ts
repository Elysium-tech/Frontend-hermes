import { describe, expect, it } from 'vitest'
import {
  CreateChannelSchema,
  CreateGuildSchema,
  backendGuildToGuild,
  backendGuildToServer,
  guildShort,
  type BackendGuild,
} from './server.schema'

const backendGuild: BackendGuild = {
  id: 'g-1',
  slug: 'comunidade-hermes',
  name: 'Comunidade Hermes',
  channels: [{ id: 'ch-1', name: 'geral', type: 'TEXT' }],
}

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

  it('preserva o slug do backend nos modelos de guild e servidor', () => {
    expect(backendGuildToGuild(backendGuild, true)).toMatchObject({
      id: 'g-1',
      slug: 'comunidade-hermes',
      active: true,
    })
    expect(backendGuildToServer(backendGuild)).toMatchObject({
      id: 'g-1',
      slug: 'comunidade-hermes',
    })
  })
})
