import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { serverApi } from '@/features/servers/services/server.api'
import {
  backendGuildToGuild,
  backendGuildToServer,
  type BackendChannel,
  type BackendGuild,
  type CreateChannelInput,
  type CreateGuildInput,
  type Guild,
  type Server,
  type UpdateGuildInput,
} from '@/features/servers/types/server.schema'
import { useAuthStore } from '@/features/auth/state/useAuthStore'
import {
  onChannelDeleted,
  onChannelRead,
  onChannelUnread,
  onChannelUpdated,
  onGuildDeleted,
  onGuildUpdated,
} from '@/features/chat/services/chat.socket'

export const useServersStore = defineStore('servers', () => {
  const rawGuilds = ref<BackendGuild[]>([])
  const activeGuildId = ref('')
  const activeChannelId = ref('')
  const loading = ref(false)
  const creating = ref(false)
  const creatingChannel = ref(false)
  const error = ref('')

  const guilds = computed<Guild[]>(() =>
    rawGuilds.value.map((g) => backendGuildToGuild(g, g.id === activeGuildId.value)),
  )
  const server = computed<Server | null>(() => {
    const dto = rawGuilds.value.find((g) => g.id === activeGuildId.value)
    return dto ? backendGuildToServer(dto) : null
  })
  const activeGuild = computed<BackendGuild | null>(
    () => rawGuilds.value.find((g) => g.id === activeGuildId.value) ?? null,
  )
  const activeRole = computed<string>(() => {
    const guild = activeGuild.value
    if (!guild) return 'MEMBER'
    if (guild.role) return String(guild.role).toUpperCase()
    return guild.ownerId && guild.ownerId === useAuthStore().user?.id ? 'OWNER' : 'MEMBER'
  })

  /** Checa permissão RBAC vinda do backend (fallback legado: dono da guild). */
  function can(permission: string): boolean {
    const guild = activeGuild.value
    if (!guild) return false
    if (Array.isArray(guild.permissions)) return guild.permissions.includes(permission)
    return Boolean(guild.ownerId) && guild.ownerId === useAuthStore().user?.id
  }

  function handleUnauthorized(status?: number) {
    if (status === 401) {
      useAuthStore().clearSession()
    }
  }

  function firstChannelOf(guildId: string): string {
    return rawGuilds.value.find((g) => g.id === guildId)?.channels[0]?.id ?? ''
  }

  function slugForGuild(identifier?: string): string {
    if (!identifier) return ''
    const guild = rawGuilds.value.find((g) => g.id === identifier || g.slug === identifier)
    return guild?.slug || guild?.id || identifier
  }

  function resolveIds(
    routeGuildIdentifier?: string,
    routeChannelId?: string,
  ): { guildId: string; channelId: string } | null {
    if (!rawGuilds.value.length) return null
    const guild =
      rawGuilds.value.find(
        (g) => g.slug === routeGuildIdentifier || g.id === routeGuildIdentifier,
      ) ?? rawGuilds.value[0]
    const channel =
      guild.channels.find((c) => c.id === routeChannelId) ?? guild.channels[0]
    return { guildId: guild.id, channelId: channel?.id ?? '' }
  }

  async function refresh(): Promise<void> {
    loading.value = true
    error.value = ''
    const res = await serverApi.listGuilds()
    loading.value = false
    if (!res.success) {
      error.value = res.message
      handleUnauthorized(res.status)
      return
    }
    rawGuilds.value = res.body
    if (activeGuildId.value && !rawGuilds.value.some((g) => g.id === activeGuildId.value)) {
      activeGuildId.value = ''
      activeChannelId.value = ''
    }
  }

  /** Compat: carrega a lista e opcionalmente seleciona um guild. */
  async function load(guildIdOrSlug?: string): Promise<void> {
    await refresh()
    if (!guildIdOrSlug) return
    const target = rawGuilds.value.find(
      (g) => g.id === guildIdOrSlug || g.slug === guildIdOrSlug,
    )
    if (target) selectGuild(target.id)
  }

  function selectGuild(idOrSlug: string) {
    const guild = rawGuilds.value.find((g) => g.id === idOrSlug || g.slug === idOrSlug)
    const id = guild?.id ?? idOrSlug
    activeGuildId.value = id
    const current = activeChannelId.value
    if (guild && current && !guild.channels.some((c) => c.id === current)) {
      activeChannelId.value = guild.channels[0]?.id ?? ''
    }
    if (!activeChannelId.value) {
      activeChannelId.value = firstChannelOf(id)
    }
  }

  function selectChannel(id: string) {
    activeChannelId.value = id
  }

  function setChannelUnread(channelId: string, unreadCount: number, mentionCount: number) {
    rawGuilds.value = rawGuilds.value.map((guild) => {
      if (!guild.channels.some((channel) => channel.id === channelId)) return guild
      return {
        ...guild,
        channels: guild.channels.map((channel) =>
          channel.id === channelId
            ? { ...channel, unreadCount, mentionCount, unread: unreadCount > 0 }
            : channel,
        ),
      }
    })
  }

  async function markChannelRead(channelId: string, lastReadMessageId?: string): Promise<void> {
    if (!channelId) return
    setChannelUnread(channelId, 0, 0)
    const res = await serverApi.markChannelRead(channelId, lastReadMessageId)
    if (!res.success) {
      handleUnauthorized(res.status)
    }
  }

  async function createGuild(input: CreateGuildInput): Promise<BackendGuild | null> {
    creating.value = true
    error.value = ''
    const res = await serverApi.createGuild(input)
    creating.value = false
    if (!res.success) {
      error.value = res.message
      handleUnauthorized(res.status)
      return null
    }
    const raw = res.body as unknown as {
      guild?: BackendGuild
      defaultChannel?: BackendChannel
    } & BackendGuild
    const guildData = raw.guild ?? raw
    const created: BackendGuild = {
      ...guildData,
      slug: guildData.slug || guildData.id,
      role: guildData.role ?? 'OWNER',
      channels:
        guildData.channels ??
        (raw.defaultChannel ? [raw.defaultChannel] : []),
    }
    rawGuilds.value = [...rawGuilds.value, created]
    selectGuild(created.id)
    return created
  }

  async function createChannel(
    guildId: string,
    input: CreateChannelInput,
  ): Promise<BackendChannel | null> {
    creatingChannel.value = true
    error.value = ''
    const res = await serverApi.createChannel(guildId, input)
    creatingChannel.value = false
    if (!res.success) {
      error.value = res.message
      handleUnauthorized(res.status)
      return null
    }
    const guild = rawGuilds.value.find((item) => item.id === guildId)
    if (guild) guild.channels = [...guild.channels, res.body]
    return res.body
  }

  async function updateGuild(
    guildId: string,
    input: UpdateGuildInput,
  ): Promise<boolean> {
    error.value = ''
    const res = await serverApi.updateGuild(guildId, input)
    if (!res.success) {
      error.value = res.message
      handleUnauthorized(res.status)
      return false
    }
    rawGuilds.value = rawGuilds.value.map((g) =>
      g.id === guildId
        ? {
            ...g,
            name: res.body.name,
            description: res.body.description,
            slug: res.body.slug || g.slug,
            iconUrl: res.body.iconUrl !== undefined ? res.body.iconUrl : g.iconUrl,
          }
        : g,
    )
    return true
  }

  async function deleteGuild(guildId: string): Promise<boolean> {
    error.value = ''
    const res = await serverApi.deleteGuild(guildId)
    if (!res.success) {
      error.value = res.message
      handleUnauthorized(res.status)
      return false
    }
    rawGuilds.value = rawGuilds.value.filter((g) => g.id !== guildId)
    if (activeGuildId.value === guildId) {
      const next = rawGuilds.value[0]
      activeGuildId.value = next?.id ?? ''
      activeChannelId.value = next?.channels[0]?.id ?? ''
    }
    return true
  }

  async function updateChannel(
    channelId: string,
    input: { name: string; topic?: string },
  ): Promise<boolean> {
    error.value = ''
    const res = await serverApi.updateChannel(channelId, input)
    if (!res.success) {
      error.value = res.message
      handleUnauthorized(res.status)
      return false
    }
    rawGuilds.value = rawGuilds.value.map((g) => ({
      ...g,
      channels: g.channels.map((c) =>
        c.id === channelId ? { ...c, name: res.body.name, topic: res.body.topic } : c,
      ),
    }))
    return true
  }

  async function deleteChannel(channelId: string): Promise<boolean> {
    error.value = ''
    const res = await serverApi.deleteChannel(channelId)
    if (!res.success) {
      error.value = res.message
      handleUnauthorized(res.status)
      return false
    }
    rawGuilds.value = rawGuilds.value.map((g) => ({
      ...g,
      channels: g.channels.filter((c) => c.id !== channelId),
    }))
    if (activeChannelId.value === channelId) {
      activeChannelId.value = firstChannelOf(activeGuildId.value)
    }
    return true
  }

  let realtimeBound = false
  function bindRealtime() {
    if (realtimeBound) return
    realtimeBound = true
    onChannelUnread((p) => {
      setChannelUnread(p.channelId, p.unreadCount, p.mentionCount)
    })
    onChannelRead((p) => {
      setChannelUnread(p.channelId, 0, 0)
    })
    onGuildUpdated((p) => {
      rawGuilds.value = rawGuilds.value.map((g) =>
        g.id === p.id
          ? {
              ...g,
              name: p.name,
              description: p.description ?? g.description,
              slug: p.slug || g.slug,
              iconUrl: (p as { iconUrl?: string | null }).iconUrl !== undefined
                ? (p as { iconUrl?: string | null }).iconUrl
                : g.iconUrl,
            }
          : g,
      )
    })
    onGuildDeleted((p) => {
      rawGuilds.value = rawGuilds.value.filter((g) => g.id !== p.id)
      if (activeGuildId.value === p.id) {
        const next = rawGuilds.value[0]
        activeGuildId.value = next?.id ?? ''
        activeChannelId.value = next?.channels[0]?.id ?? ''
      }
    })
    onChannelUpdated((p) => {
      rawGuilds.value = rawGuilds.value.map((g) =>
        g.id === p.guildId
          ? {
              ...g,
              channels: g.channels.map((c) =>
                c.id === p.id ? { ...c, name: p.name, topic: p.topic ?? c.topic } : c,
              ),
            }
          : g,
      )
    })
    onChannelDeleted((p) => {
      rawGuilds.value = rawGuilds.value.map((g) =>
        g.id === p.guildId
          ? { ...g, channels: g.channels.filter((c) => c.id !== p.id) }
          : g,
      )
      if (activeChannelId.value === p.id) {
        activeChannelId.value = firstChannelOf(activeGuildId.value)
      }
    })
  }

  return {
    rawGuilds,
    guilds,
    server,
    activeGuild,
    activeRole,
    can,
    activeGuildId,
    activeChannelId,
    loading,
    creating,
    creatingChannel,
    error,
    refresh,
    load,
    selectGuild,
    selectChannel,
    setChannelUnread,
    markChannelRead,
    createGuild,
    createChannel,
    updateGuild,
    deleteGuild,
    updateChannel,
    deleteChannel,
    bindRealtime,
    resolveIds,
    firstChannelOf,
    slugForGuild,
  }
})
