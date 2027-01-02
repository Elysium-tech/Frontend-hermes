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

  it('preserva o slug e iconUrl do backend nos modelos de guild e servidor', () => {
    const withIcon: BackendGuild = {
      ...backendGuild,
      iconUrl: 'https://cdn.example/icon.png',
    }
    expect(backendGuildToGuild(withIcon, true)).toMatchObject({
      id: 'g-1',
      slug: 'comunidade-hermes',
      iconUrl: 'https://cdn.example/icon.png',
      active: true,
    })
    expect(backendGuildToServer(withIcon)).toMatchObject({
      id: 'g-1',
      slug: 'comunidade-hermes',
      iconUrl: 'https://cdn.example/icon.png',
    })
  })

  it('valida iconUrl na criação de servidor', () => {
    expect(
      CreateGuildSchema.safeParse({
        name: 'Comunidade',
        iconUrl: '/media/image/11111111-2222-3333-4444-555555555555.webp',
      }).success,
    ).toBe(true)
    expect(
      CreateGuildSchema.safeParse({
        name: 'Comunidade',
        iconUrl: '',
      }).success,
    ).toBe(true)
    expect(
      CreateGuildSchema.safeParse({
        name: 'Comunidade',
        iconUrl: 'https://cdn.example/logo.webp',
      }).success,
    ).toBe(false)
    expect(
      CreateGuildSchema.safeParse({
        name: 'Comunidade',
        iconUrl: 'javascript:alert(1)',
      }).success,
    ).toBe(false)
  })
})
