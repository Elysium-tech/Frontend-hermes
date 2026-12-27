<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import CallOverlay from '@/features/calls/components/CallOverlay.vue'
import { useCallStore } from '@/features/calls/state/useCallStore'
import { useServersStore } from '@/features/servers/state/useServersStore'

const route = useRoute()
const router = useRouter()
const servers = useServersStore()
const call = useCallStore()

const guildId = computed(() => String(route.params.guildId ?? ''))
const channelId = computed(() => String(route.params.channelId ?? ''))

const guildName = computed(
  () => servers.rawGuilds.find((guild) => guild.id === guildId.value)?.name ?? '',
)
const channelName = computed(
  () =>
    servers.server?.groups
      .flatMap((group) => group.channels)
      .find((channel) => channel.id === channelId.value)?.name ??
    servers.rawGuilds
      .find((guild) => guild.id === guildId.value)
      ?.channels.find((channel) => channel.id === channelId.value)?.name ??
    '',
)

onMounted(() => {
  if (guildId.value && !servers.rawGuilds.length) void servers.load(guildId.value)
  if (guildId.value) void call.loadGuildParticipants(guildId.value)
})

function handleMinimize() {
  router.push(`/servers/${guildId.value}/${channelId.value}`)
}
</script>

<template>
  <CallOverlay
    :guild-id="guildId"
    :channel-id="channelId"
    :channel-name="channelName"
    :guild-name="guildName"
    mode="fullscreen"
    @minimize="handleMinimize"
  />
</template>
