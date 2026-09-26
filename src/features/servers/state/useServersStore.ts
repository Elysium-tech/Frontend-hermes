import { ref } from 'vue'
import { defineStore } from 'pinia'
import { serverService } from '@/features/servers/services/server.mock'
import type { Guild, Server } from '@/features/servers/types/server.schema'

export const useServersStore = defineStore('servers', () => {
  const guilds = ref<Guild[]>([])
  const server = ref<Server | null>(null)
  const activeChannelId = ref('midia')
  const loading = ref(false)

  async function load(serverId = 'arcadium') {
    loading.value = true
    guilds.value = await serverService.listGuilds()
    server.value = await serverService.getServer(serverId)
    loading.value = false
  }

  function selectChannel(id: string) {
    activeChannelId.value = id
  }

  return { guilds, server, activeChannelId, loading, load, selectChannel }
})
