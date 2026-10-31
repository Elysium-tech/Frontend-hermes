<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import CallOverlay from '@/features/calls/components/CallOverlay.vue'
import { useServersStore } from '@/features/servers/state/useServersStore'

const route = useRoute()
const router = useRouter()
const servers = useServersStore()

const guildId = computed(() => String(route.params.guildId ?? ''))
const channelId = computed(() => String(route.params.channelId ?? ''))
const channelName = computed(() => {
  const guild = servers.rawGuilds.find((g) => g.id === guildId.value)
  return guild?.channels.find((c) => c.id === channelId.value)?.name ?? ''
})

onMounted(() => {
  // Acesso direto por link: garante o contexto de guild/canal carregado.
  if (guildId.value && !servers.rawGuilds.length) void servers.load(guildId.value)
})

function handleEnded() {
  router.push(`/servers/${guildId.value}/${channelId.value}`)
}
</script>

<template>
  <CallOverlay
    :guild-id="guildId"
    :channel-id="channelId"
    :channel-name="channelName"
    @ended="handleEnded"
  />
</template>
