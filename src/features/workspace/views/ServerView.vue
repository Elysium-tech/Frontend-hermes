<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import GuildRail from '@/features/servers/components/GuildRail.vue'
import ChannelSidebar from '@/features/servers/components/ChannelSidebar.vue'
import CreateGuildForm from '@/features/servers/components/CreateGuildForm.vue'
import type { CreateGuildInput } from '@/features/servers/types/server.schema'
import ChatHeader from '@/features/chat/components/ChatHeader.vue'
import MessageList from '@/features/chat/components/MessageList.vue'
import ChatInput from '@/features/chat/components/ChatInput.vue'
import MemberList from '@/features/members/components/MemberList.vue'
import { useServersStore } from '@/features/servers/state/useServersStore'
import { useChatStore } from '@/features/chat/state/useChatStore'
import { useMembersStore } from '@/features/members/state/useMembersStore'
import { useAuthStore } from '@/features/auth/state/useAuthStore'

const props = defineProps<{ serverId?: string; channelId?: string }>()

const route = useRoute()
const router = useRouter()
const servers = useServersStore()
const chat = useChatStore()
const members = useMembersStore()
const auth = useAuthStore()
const showMembers = ref(true)
const initializing = ref(true)
const showCreate = ref(false)

const routeServerId = computed(() => (props.serverId as string | undefined) ?? (route.params.serverId as string | undefined))
const routeChannelId = computed(() => (props.channelId as string | undefined) ?? (route.params.channelId as string | undefined))

const hasGuilds = computed(() => servers.rawGuilds.length > 0)
const hasChannel = computed(() => Boolean(servers.activeChannelId))
const activeGuildDto = computed(() => servers.rawGuilds.find((g) => g.id === servers.activeGuildId))
const canShare = computed(
  () => Boolean(activeGuildDto.value?.ownerId) && activeGuildDto.value?.ownerId === auth.user?.id,
)

const activeChannel = computed(() =>
  servers.server?.groups.flatMap((g) => g.channels).find((c) => c.id === servers.activeChannelId),
)

const connectionLabel = computed(() => {
  if (chat.connection === 'connected') return 'ao vivo'
  if (chat.connection === 'error') return 'erro de conexão — tentando reconectar'
  return 'desconectado — tentando reconectar'
})

async function activate(guildId: string, channelId: string) {
  servers.selectGuild(guildId)
  servers.selectChannel(channelId)
  if (!channelId) return
  await Promise.all([chat.setActive(channelId), members.load(channelId)])
}

// Resolve ids da rota contra dados reais; redireciona se ausente/inexistente.
function resolveOrRedirect(): { guildId: string; channelId: string } | null {
  const resolved = servers.resolveIds(routeServerId.value, routeChannelId.value)
  if (!resolved) return null
  if (resolved.guildId !== routeServerId.value || resolved.channelId !== routeChannelId.value) {
    router.replace(`/servers/${resolved.guildId}/${resolved.channelId}`)
  }
  return resolved
}

async function init() {
  initializing.value = true
  await servers.refresh()
  if (!hasGuilds.value) {
    initializing.value = false
    return
  }
  const resolved = resolveOrRedirect()
  if (resolved) await activate(resolved.guildId, resolved.channelId)
  initializing.value = false
}

onMounted(init)

watch([routeServerId, routeChannelId], async () => {
  if (initializing.value || !servers.rawGuilds.length) return
  const resolved = servers.resolveIds(routeServerId.value, routeChannelId.value)
  if (!resolved) return
  if (resolved.guildId !== routeServerId.value || resolved.channelId !== routeChannelId.value) {
    router.replace(`/servers/${resolved.guildId}/${resolved.channelId}`)
    return
  }
  if (resolved.guildId === servers.activeGuildId && resolved.channelId === chat.activeChannelId) return
  await activate(resolved.guildId, resolved.channelId)
})

function onSelectChannel(id: string) {
  if (id === chat.activeChannelId) return
  router.push(`/servers/${servers.activeGuildId}/${id}`)
}

function onSelectGuild(id: string) {
  if (id === servers.activeGuildId) return
  router.push(`/servers/${id}/${servers.firstChannelOf(id)}`)
}

async function onSend(content: string) {
  await chat.sendActive(content)
}

function onTyping() {
  chat.notifyTyping()
}

function retryChat() {
  if (chat.activeChannelId) void chat.refresh(chat.activeChannelId)
}

function retryServers() {
  void init()
}

async function onCreateGuild(input: CreateGuildInput) {
  const dto = await servers.createGuild(input)
  if (!dto) return
  showCreate.value = false
  router.push(`/servers/${dto.id}/${dto.channels[0]?.id ?? ''}`)
}

function startCall() {
  const gid = servers.activeGuildId
  const cid = chat.activeChannelId
  if (!gid || !cid) return
  router.push(`/calls/${gid}/${cid}`)
}
</script>

<template>
  <div class="bg-background text-foreground flex h-screen overflow-hidden">
    <GuildRail
      :guilds="servers.guilds"
      :active-guild-id="servers.activeGuildId"
      @select="onSelectGuild"
      @create="showCreate = true"
    />
    <ChannelSidebar
      :server="servers.server"
      :active-channel-id="servers.activeChannelId"
      :loading="servers.loading"
      :guild-id="servers.activeGuildId"
      :can-share="canShare"
      @select="onSelectChannel"
    />

    <main v-if="initializing || servers.loading" class="bg-background flex min-w-0 flex-1 items-center justify-center">
      <p class="text-muted-foreground text-sm">Carregando workspace...</p>
    </main>

    <main
      v-else-if="servers.error && !hasGuilds"
      class="bg-background flex min-w-0 flex-1 flex-col items-center justify-center gap-3 p-6 text-center"
    >
      <p class="text-destructive text-sm">{{ servers.error }}</p>
      <button class="font-semibold underline" @click="retryServers">Tentar de novo</button>
    </main>

    <main
      v-else-if="!hasGuilds || showCreate"
      class="bg-background flex min-w-0 flex-1 flex-col items-center justify-center gap-4 p-6"
    >
      <div v-if="!hasGuilds && !showCreate" class="max-w-md text-center">
        <h1 class="mb-2 text-2xl font-extrabold">Você ainda não tem servidores</h1>
        <p class="text-muted-foreground text-sm">Crie o primeiro para começar a conversar com sua comunidade.</p>
      </div>
      <CreateGuildForm :loading="servers.creating" :server-error="servers.error" @submit="onCreateGuild" />
      <button v-if="hasGuilds" class="text-muted-foreground text-sm underline" @click="showCreate = false">
        Voltar
      </button>
    </main>

    <main v-else-if="!hasChannel" class="bg-background flex min-w-0 flex-1 flex-col items-center justify-center gap-2 p-6 text-center">
      <h1 class="text-xl font-extrabold">{{ servers.server?.name ?? 'Servidor' }}</h1>
      <p class="text-muted-foreground text-sm">Este servidor ainda não tem canais.</p>
    </main>

    <main v-else class="bg-background flex min-w-0 flex-1 flex-col">
      <ChatHeader
        :channel-name="activeChannel?.name ?? 'canal'"
        :topic="activeChannel?.topic ?? ''"
        @toggle-members="showMembers = !showMembers"
        @start-call="startCall"
      />
      <div
        class="border-border text-muted-foreground border-b px-4 py-1 text-[11px]"
        :class="chat.connection === 'connected' ? 'text-emerald-500' : 'text-amber-500'"
      >
        {{ connectionLabel }}
        <span v-if="chat.typingUsers.length"> · {{ chat.typingUsers.join(', ') }} digitando…</span>
      </div>
      <div v-if="chat.error" class="border-destructive/30 text-destructive border-b px-4 py-2 text-xs">
        {{ chat.error }}
        <button class="ml-2 font-semibold underline" @click="retryChat">Tentar de novo</button>
      </div>
      <MessageList :messages="chat.messages" :loading="chat.loading" />
      <ChatInput
        :channel-name="activeChannel?.name ?? 'canal'"
        :sending="chat.sending"
        :disabled="chat.loading || !hasChannel"
        @send="onSend"
        @typing="onTyping"
      />
    </main>

    <MemberList v-if="showMembers && hasGuilds && hasChannel" :groups="members.groups" :loading="members.loading" />
  </div>
</template>
