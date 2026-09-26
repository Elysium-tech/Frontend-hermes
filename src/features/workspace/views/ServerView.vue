<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import GuildRail from '@/features/servers/components/GuildRail.vue'
import ChannelSidebar from '@/features/servers/components/ChannelSidebar.vue'
import ChatHeader from '@/features/chat/components/ChatHeader.vue'
import MessageList from '@/features/chat/components/MessageList.vue'
import ChatInput from '@/features/chat/components/ChatInput.vue'
import MemberList from '@/features/members/components/MemberList.vue'
import { useServersStore } from '@/features/servers/state/useServersStore'
import { useChatStore } from '@/features/chat/state/useChatStore'
import { useMembersStore } from '@/features/members/state/useMembersStore'

const props = defineProps<{ serverId?: string; channelId?: string }>()

const route = useRoute()
const router = useRouter()
const servers = useServersStore()
const chat = useChatStore()
const members = useMembersStore()
const showMembers = ref(true)

const serverId = computed(() => (props.serverId as string) ?? (route.params.serverId as string) ?? 'arcadium')
const channelId = computed(() => (props.channelId as string) ?? (route.params.channelId as string) ?? 'midia')

const activeChannel = computed(() =>
  servers.server?.groups.flatMap((g) => g.channels).find((c) => c.id === servers.activeChannelId),
)

async function loadAll() {
  await servers.load(serverId.value)
  if (channelId.value) servers.selectChannel(channelId.value)
  await Promise.all([chat.load(servers.activeChannelId), members.load(serverId.value)])
}

onMounted(loadAll)
watch(channelId, loadAll)

function onSelect(id: string) {
  servers.selectChannel(id)
  router.push(`/servers/${serverId.value}/${id}`)
  chat.load(id)
}
</script>

<template>
  <div class="bg-background text-foreground flex h-screen overflow-hidden">
    <GuildRail :guilds="servers.guilds" />
    <ChannelSidebar :server="servers.server" :active-channel-id="servers.activeChannelId" @select="onSelect" />

    <main class="bg-background flex min-w-0 flex-1 flex-col">
      <ChatHeader
        :channel-name="activeChannel?.name ?? 'mídia'"
        :topic="activeChannel?.topic ?? 'Corta pra mim Persival, corta pra mim... Olha essas ibagens!'"
        @toggle-members="showMembers = !showMembers"
      />
      <MessageList :messages="chat.messages" :loading="chat.loading" />
      <ChatInput :channel-name="activeChannel?.name ?? 'mídia'" @send="chat.send" />
    </main>

    <MemberList v-if="showMembers" :groups="members.groups" />
  </div>
</template>
