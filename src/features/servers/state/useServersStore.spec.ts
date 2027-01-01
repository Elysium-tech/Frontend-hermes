import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'

const { listGuildsMock, updateGuildMock } = vi.hoisted(() => ({
  listGuildsMock: vi.fn(),
  updateGuildMock: vi.fn(),
}))

vi.mock('@/features/servers/services/server.api', () => ({
  serverApi: {
    listGuilds: listGuildsMock,
    createGuild: vi.fn(),
    createChannel: vi.fn(),
    updateGuild: updateGuildMock,
    deleteGuild: vi.fn(),
    updateChannel: vi.fn(),
    deleteChannel: vi.fn(),
    markChannelRead: vi.fn(),
  },
}))

vi.mock('@/features/chat/services/chat.socket', () => ({
  onChannelDeleted: vi.fn(() => () => undefined),
  onChannelRead: vi.fn(() => () => undefined),
  onChannelUnread: vi.fn(() => () => undefined),
  onChannelUpdated: vi.fn(() => () => undefined),
  onGuildDeleted: vi.fn(() => () => undefined),
  onGuildUpdated: vi.fn(() => () => undefined),
}))

vi.mock('@/features/auth/state/useAuthStore', () => ({
  useAuthStore: () => ({ user: { id: 'user-1' }, clearSession: vi.fn() }),
}))

import { useServersStore } from './useServersStore'
import type { BackendGuild } from '@/features/servers/types/server.schema'

const guilds: BackendGuild[] = [
  {
    id: 'g-1',
    slug: 'arcadium',
    name: 'Arcadium',
    ownerId: 'user-1',
    role: 'OWNER',
    channels: [
      { id: 'ch-1', name: 'geral' },
      { id: 'ch-2', name: 'voz' },
    ],
  },
  {
    id: 'g-2',
    slug: 'pixel-forge',
    name: 'Pixel Forge',
    ownerId: 'owner-2',
    role: 'MEMBER',
    channels: [{ id: 'ch-3', name: 'chat' }],
  },
]

describe('useServersStore slug routing', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    setActivePinia(createPinia())
    listGuildsMock.mockResolvedValue({
      success: true,
      status: 200,
      message: 'ok',
      body: guilds,
    })
  })

  it('resolveIds aceita slug e UUID mantendo compatibilidade', async () => {
    const store = useServersStore()
    await store.refresh()

    expect(store.resolveIds('arcadium', 'ch-2')).toEqual({ guildId: 'g-1', channelId: 'ch-2' })
    expect(store.resolveIds('g-1')).toEqual({ guildId: 'g-1', channelId: 'ch-1' })
    expect(store.resolveIds('pixel-forge', 'inexistente')).toEqual({
      guildId: 'g-2',
      channelId: 'ch-3',
    })
    expect(store.resolveIds('slug-que-nao-existe')).toEqual({
      guildId: 'g-1',
      channelId: 'ch-1',
    })
  })

  it('slugForGuild retorna o slug canônico a partir do id ou slug', async () => {
    const store = useServersStore()
    await store.refresh()

    expect(store.slugForGuild('g-1')).toBe('arcadium')
    expect(store.slugForGuild('pixel-forge')).toBe('pixel-forge')
    expect(store.slugForGuild('desconhecido')).toBe('desconhecido')
    expect(store.slugForGuild()).toBe('')
  })

  it('load seleciona servidor tanto por slug quanto por UUID', async () => {
    const store = useServersStore()
    await store.load('pixel-forge')
    expect(store.activeGuildId).toBe('g-2')
    expect(store.activeChannelId).toBe('ch-3')

    await store.load('g-1')
    expect(store.activeGuildId).toBe('g-1')
    expect(store.activeChannelId).toBe('ch-1')
  })

  it('updateGuild atualiza o slug e iconUrl (inclusive remoção) no estado após edição', async () => {
    updateGuildMock.mockResolvedValueOnce({
      success: true,
      status: 200,
      message: 'ok',
      body: {
        ...guilds[0],
        slug: 'arcadium-novo',
        name: 'Arcadium Novo',
        iconUrl: 'https://cdn.example/arcadium.png',
      },
    })
    const store = useServersStore()
    await store.refresh()

    const ok = await store.updateGuild('g-1', {
      name: 'Arcadium Novo',
      slug: 'arcadium-novo',
      iconUrl: 'https://cdn.example/arcadium.png',
    })

    expect(ok).toBe(true)
    expect(store.rawGuilds[0]?.slug).toBe('arcadium-novo')
    expect(store.rawGuilds[0]?.iconUrl).toBe('https://cdn.example/arcadium.png')
    expect(store.slugForGuild('g-1')).toBe('arcadium-novo')

    updateGuildMock.mockResolvedValueOnce({
      success: true,
      status: 200,
      message: 'ok',
      body: { ...guilds[0], slug: 'arcadium-novo', name: 'Arcadium Novo', iconUrl: null },
    })
    await store.updateGuild('g-1', { name: 'Arcadium Novo', iconUrl: null })
    expect(store.rawGuilds[0]?.iconUrl).toBeNull()
  })
})
