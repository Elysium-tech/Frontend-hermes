<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import CallOverlay from '@/features/calls/components/CallOverlay.vue'
import { useCallStore } from '@/features/calls/state/useCallStore'
import { useServersStore } from '@/features/servers/state/useServersStore'
import { ROUTES } from '@/shared/constants/routes'

const route = useRoute()
const router = useRouter()
const servers = useServersStore()
const call = useCallStore()

const routeGuildIdentifier = computed(() => String(route.params.guildId ?? ''))
const guild = computed(
  () =>
    servers.rawGuilds.find(
      (item) =>
        item.id === routeGuildIdentifier.value || item.slug === routeGuildIdentifier.value,
    ) ?? null,
)
const guildId = computed(() => guild.value?.id ?? routeGuildIdentifier.value)
const channelId = computed(() => String(route.params.channelId ?? ''))
const guildName = computed(() => guild.value?.name ?? '')
const channelName = computed(
  () => guild.value?.channels.find((channel) => channel.id === channelId.value)?.name ?? '',
)

onMounted(async () => {
  if (!routeGuildIdentifier.value) return
  if (!servers.rawGuilds.length) await servers.load(routeGuildIdentifier.value)
  if (guild.value) void call.loadGuildParticipants(guild.value.id)
})

function handleMinimize() {
  const slug = guild.value?.slug || routeGuildIdentifier.value
  router.push(ROUTES.server(slug, channelId.value))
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
