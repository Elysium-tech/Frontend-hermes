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
} from '@/features/servers/types/server.schema'
import { useAuthStore } from '@/features/auth/state/useAuthStore'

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

  function resolveIds(
    routeGuildId?: string,
    routeChannelId?: string,
  ): { guildId: string; channelId: string } | null {
    if (!rawGuilds.value.length) return null
    const guild = rawGuilds.value.find((g) => g.id === routeGuildId) ?? rawGuilds.value[0]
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
  async function load(guildId?: string): Promise<void> {
    await refresh()
    if (guildId && rawGuilds.value.some((g) => g.id === guildId)) {
      selectGuild(guildId)
    }
  }

  function selectGuild(id: string) {
    activeGuildId.value = id
    const current = activeChannelId.value
    const guild = rawGuilds.value.find((g) => g.id === id)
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
    const raw = res.body as unknown as { guild?: BackendGuild } & BackendGuild
    const created: BackendGuild = {
      ...(raw.guild ?? raw),
      channels: (raw.guild ?? raw).channels ?? [],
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
    createGuild,
    createChannel,
    resolveIds,
    firstChannelOf,
  }
})
