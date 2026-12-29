<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useMediaQuery } from '@vueuse/core'
import { Hash, MessageSquare, Plus } from '@lucide/vue'
import GuildRail from '@/features/servers/components/GuildRail.vue'
import ChannelSidebar from '@/features/servers/components/ChannelSidebar.vue'
import CreateGuildForm from '@/features/servers/components/CreateGuildForm.vue'
import CreateChannelForm from '@/features/servers/components/CreateChannelForm.vue'
import {
  GUILD_PERMISSIONS,
  type CreateChannelInput,
  type CreateGuildInput,
} from '@/features/servers/types/server.schema'
import ChatHeader from '@/features/chat/components/ChatHeader.vue'
import MessageList from '@/features/chat/components/MessageList.vue'
import ChatInput from '@/features/chat/components/ChatInput.vue'
import MemberList from '@/features/members/components/MemberList.vue'
import { roleLabel, type AssignableRole } from '@/features/members/types/member.schema'
import { membersApi } from '@/features/members/services/members.api'
import { onGuildEvent, type GuildEvent } from '@/features/chat/services/chat.socket'
import CallOverlay from '@/features/calls/components/CallOverlay.vue'
import VoiceLobby from '@/features/calls/components/VoiceLobby.vue'
import { useCallStore } from '@/features/calls/state/useCallStore'
import Modal from '@/shared/components/ui/Modal.vue'
import Card from '@/shared/components/ui/Card.vue'
import Button from '@/shared/components/ui/Button.vue'
import EmptyState from '@/shared/components/ui/EmptyState.vue'
import HermesLogo from '@/shared/components/HermesLogo.vue'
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
const call = useCallStore()

const isDesktop = useMediaQuery('(min-width: 1024px)')
const showMembers = ref(true)
const drawer = ref<'channels' | 'members' | null>(null)
const showCreateGuild = ref(false)
const showCreateChannel = ref(false)
const replyTo = ref<{ author: string; excerpt: string } | null>(null)
const composer = ref<{ focus: () => void } | null>(null)
const initializing = ref(true)
const pendingCallChannelId = ref<string | null>(null)
const enteringCall = ref(false)
const callFullscreen = ref(false)

const routeServerId = computed(
  () => (props.serverId as string | undefined) ?? (route.params.serverId as string | undefined),
)
const routeChannelId = computed(
  () => (props.channelId as string | undefined) ?? (route.params.channelId as string | undefined),
)

const hasGuilds = computed(() => servers.rawGuilds.length > 0)
const hasChannel = computed(() => Boolean(servers.activeChannelId))
const canManage = computed(() => servers.can(GUILD_PERMISSIONS.channelCreate))
const canInvite = computed(() => servers.can(GUILD_PERMISSIONS.inviteCreate))
const isOwner = computed(() => servers.activeRole === 'OWNER')
const canManageRoles = computed(() => servers.can(GUILD_PERMISSIONS.memberRole))
const transferTarget = ref<{ userId: string; name: string } | null>(null)
const memberActionBusy = ref(false)
const memberFeedback = ref<{ kind: 'success' | 'error'; text: string } | null>(null)
let feedbackTimer: ReturnType<typeof setTimeout> | null = null
let unbindGuildEvents: (() => void) | null = null
const activeChannel = computed(() =>
  servers.server?.groups
    .flatMap((group) => group.channels)
    .find((channel) => channel.id === servers.activeChannelId),
)
const hasMoreMessages = computed(() => Boolean(chat.nextCursor[chat.activeChannelId]))
const membersOpen = computed(() =>
  isDesktop.value ? showMembers.value : drawer.value === 'members',
)
const callActive = computed(() => call.isActive || call.isBusy)

function channelNameFor(guildId: string, channelId: string): string {
  const guild = servers.rawGuilds.find((item) => item.id === guildId)
  return guild?.channels.find((channel) => channel.id === channelId)?.name ?? ''
}

const lobbyChannelName = computed(() =>
  pendingCallChannelId.value && servers.activeGuildId
    ? channelNameFor(servers.activeGuildId, pendingCallChannelId.value)
    : '',
)
const lobbyParticipants = computed(() =>
  pendingCallChannelId.value ? call.participantsForChannel(pendingCallChannelId.value) : [],
)
const lobbyError = computed(() =>
  call.phase === 'active' || call.phase === 'connecting' ? '' : call.mediaError || call.error,
)
const callChannelName = computed(() =>
  call.channelId ? channelNameFor(call.guildId, call.channelId) : '',
)
const callGuildName = computed(
  () => servers.rawGuilds.find((item) => item.id === call.guildId)?.name ?? '',
)

async function activate(guildId: string, channelId: string) {
  servers.selectGuild(guildId)
  servers.selectChannel(channelId)
  void call.loadGuildParticipants(guildId)
  if (!channelId) return
  await Promise.all([chat.setActive(channelId), members.load(channelId)])
}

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

onMounted(() => {
  unbindGuildEvents = onGuildEvent((event) => {
    void handleGuildEvent(event)
  })
  void init()
})

onBeforeUnmount(() => {
  unbindGuildEvents?.()
  unbindGuildEvents = null
  if (feedbackTimer) clearTimeout(feedbackTimer)
})

watch(isDesktop, (desktop) => {
  if (desktop) drawer.value = null
})

watch(
  () => call.phase,
  (phase) => {
    if (phase !== 'active' && phase !== 'connecting') callFullscreen.value = false
    if (
      phase === 'ended' &&
      call.error &&
      call.guildId === servers.activeGuildId &&
      call.channelId
    ) {
      pendingCallChannelId.value = call.channelId
    }
  },
)

watch([routeServerId, routeChannelId], async () => {
  drawer.value = null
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
  drawer.value = null
  if (id === chat.activeChannelId) return
  router.push(`/servers/${servers.activeGuildId}/${id}`)
}

function onSelectGuild(id: string) {
  drawer.value = null
  if (id === servers.activeGuildId) return
  router.push(`/servers/${id}/${servers.firstChannelOf(id)}`)
}

function openCallLobby(channelId: string) {
  if (!channelId || !servers.activeGuildId) return
  if (
    (call.isActive || call.isBusy) &&
    call.guildId === servers.activeGuildId &&
    call.channelId === channelId
  ) {
    callFullscreen.value = true
    return
  }
  pendingCallChannelId.value = channelId
}

function onJoinVoice(id: string) {
  drawer.value = null
  openCallLobby(id)
}

async function onEnterCall() {
  const guildId = servers.activeGuildId
  const channelId = pendingCallChannelId.value
  if (!guildId || !channelId || enteringCall.value) return
  enteringCall.value = true
  await call.start(guildId, channelId)
  enteringCall.value = false
  if (call.phase === 'active' || call.phase === 'connecting') {
    pendingCallChannelId.value = null
    callFullscreen.value = false
  }
}

async function onSend(content: string) {
  await chat.sendActive(content)
}

function onReply(payload: { author: string; excerpt: string }) {
  replyTo.value = payload
  composer.value?.focus()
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

function toggleMembers() {
  if (isDesktop.value) {
    showMembers.value = !showMembers.value
    return
  }
  drawer.value = drawer.value === 'members' ? null : 'members'
}

function openCreateChannel() {
  drawer.value = null
  showCreateChannel.value = true
}

async function onCreateGuild(input: CreateGuildInput) {
  const dto = await servers.createGuild(input)
  if (!dto) return
  showCreateGuild.value = false
  router.push(`/servers/${dto.id}/${dto.channels[0]?.id ?? ''}`)
}

async function onCreateChannel(input: CreateChannelInput) {
  if (!servers.activeGuildId) return
  const channel = await servers.createChannel(servers.activeGuildId, input)
  if (!channel) return
  showCreateChannel.value = false
  router.push(`/servers/${servers.activeGuildId}/${channel.id}`)
}

function startCall() {
  const channelId = chat.activeChannelId
  if (!channelId) return
  openCallLobby(channelId)
}

function showMemberFeedback(kind: 'success' | 'error', text: string) {
  memberFeedback.value = { kind, text }
  if (feedbackTimer) clearTimeout(feedbackTimer)
  feedbackTimer = setTimeout(() => {
    memberFeedback.value = null
  }, 4000)
}

function onRequestTransfer(payload: { userId: string; name: string }) {
  memberFeedback.value = null
  transferTarget.value = payload
}

function closeTransferModal() {
  if (memberActionBusy.value) return
  transferTarget.value = null
}

function onSetRole(payload: { userId: string; name: string; role: AssignableRole }) {
  void applyMemberRole(payload)
}

async function applyMemberRole(payload: {
  userId: string
  name: string
  role: AssignableRole
}) {
  const guildId = servers.activeGuildId
  if (!guildId || memberActionBusy.value) return
  memberActionBusy.value = true
  const res = await membersApi.updateRole(guildId, payload.userId, payload.role)
  memberActionBusy.value = false
  if (!res.success) {
    showMemberFeedback('error', res.message)
    return
  }
  members.setRole(payload.userId, res.body.role)
  showMemberFeedback('success', `${payload.name} agora é ${roleLabel(res.body.role)}.`)
}

async function confirmTransfer() {
  const target = transferTarget.value
  const guildId = servers.activeGuildId
  if (!target || !guildId || memberActionBusy.value) return
  memberActionBusy.value = true
  const res = await membersApi.transferOwnership(guildId, target.userId)
  memberActionBusy.value = false
  if (!res.success) {
    showMemberFeedback('error', res.message)
    return
  }
  transferTarget.value = null
  showMemberFeedback('success', `Propriedade transferida para ${target.name}.`)
  await servers.refresh()
  if (servers.activeChannelId) await members.load(servers.activeChannelId)
}

async function handleGuildEvent(event: GuildEvent) {
  const active = event.guildId === servers.activeGuildId
  switch (event.type) {
    case 'guild:member-updated':
      if (active && event.userId && event.role) {
        members.setRole(event.userId, event.role)
      }
      return
    case 'guild:member-removed':
      if (!active || !event.userId) return
      if (event.userId === auth.user?.id) {
        await init()
      } else {
        members.removeMember(event.userId)
      }
      return
    case 'guild:owner-transferred':
      await servers.refresh()
      if (active && servers.activeChannelId) await members.load(servers.activeChannelId)
      return
    case 'guild:updated':
      await servers.refresh()
      return
    case 'guild:deleted':
      await init()
      return
  }
}
</script>

<template>
  <div class="bg-background text-foreground flex h-dvh overflow-hidden">
    <GuildRail
      :guilds="servers.guilds"
      :active-guild-id="servers.activeGuildId"
      @select="onSelectGuild"
      @create="showCreateGuild = true"
    />

    <ChannelSidebar
      :server="servers.server"
      :active-channel-id="servers.activeChannelId"
      :loading="servers.loading"
      :guild-id="servers.activeGuildId"
      :can-share="canInvite"
      :can-manage="canManage"
      :voice-participants="call.participantsByChannel"
      @select="onSelectChannel"
      @join-voice="onJoinVoice"
      @create-channel="openCreateChannel"
    />

    <main
      v-if="initializing || (servers.loading && !hasGuilds)"
      class="bg-background flex min-w-0 flex-1 flex-col"
    >
      <div class="border-border flex h-14 items-center gap-3 border-b px-4">
        <div class="bg-muted h-4 w-32 animate-pulse rounded" />
      </div>
      <div class="space-y-4 px-4 py-6">
        <div v-for="i in 6" :key="i" class="flex animate-pulse gap-3">
          <div class="bg-muted h-10 w-10 shrink-0 rounded-full" />
          <div class="flex-1 space-y-2">
            <div class="bg-muted h-3 w-40 rounded" />
            <div class="bg-muted h-3 w-2/3 rounded" />
          </div>
        </div>
      </div>
    </main>

    <main
      v-else-if="servers.error && !hasGuilds"
      class="bg-background flex min-w-0 flex-1 flex-col items-center justify-center gap-3 p-6 text-center"
    >
      <EmptyState
        :icon="MessageSquare"
        title="Não foi possível carregar seus servidores"
        :description="servers.error"
      >
        <Button variant="outline" @click="retryServers">Tentar de novo</Button>
      </EmptyState>
    </main>

    <main
      v-else-if="!hasGuilds"
      class="bg-background flex min-w-0 flex-1 flex-col items-center justify-center gap-5 p-6"
    >
      <HermesLogo size="lg" />
      <Card class="w-full max-w-md p-6">
        <h1 class="mb-1 text-xl font-extrabold">Crie seu primeiro servidor</h1>
        <p class="text-muted-foreground mb-5 text-sm">
          Um servidor reúne seus canais de conversa, voz e as pessoas da sua comunidade.
        </p>
        <CreateGuildForm :loading="servers.creating" :server-error="servers.error" @submit="onCreateGuild" />
      </Card>
    </main>

    <main
      v-else-if="!hasChannel"
      class="bg-background flex min-w-0 flex-1 flex-col items-center justify-center gap-2 p-6 text-center"
    >
      <EmptyState
        :icon="Hash"
        :title="servers.server?.name ?? 'Servidor'"
        description="Este servidor ainda não tem canais. Crie um canal de texto para começar a conversa."
      >
        <Button v-if="canManage" @click="openCreateChannel">
          <Plus class="h-4 w-4" />
          Criar canal
        </Button>
      </EmptyState>
    </main>

    <main v-else class="bg-background flex min-w-0 flex-1 flex-col">
      <ChatHeader
        :channel-name="activeChannel?.name ?? 'canal'"
        :topic="activeChannel?.topic ?? ''"
        :connection="chat.connection"
        :members-open="membersOpen"
        @toggle-members="toggleMembers"
        @toggle-channels="drawer = 'channels'"
        @start-call="startCall"
      />

      <div
        v-if="chat.error"
        class="border-destructive/30 bg-destructive/5 text-destructive flex items-center gap-3 border-b px-4 py-2 text-xs"
      >
        <span class="min-w-0 flex-1">{{ chat.error }}</span>
        <button type="button" class="focus-brand shrink-0 font-semibold underline" @click="retryChat">
          Tentar de novo
        </button>
      </div>

      <MessageList
        :messages="chat.messages"
        :loading="chat.loading"
        :loading-more="chat.loadingMore"
        :has-more="hasMoreMessages"
        :channel-name="activeChannel?.name ?? 'canal'"
        :channel-id="chat.activeChannelId"
        @load-more="chat.loadMore()"
        @reply="onReply"
        @focus-composer="composer?.focus()"
      />

      <ChatInput
        ref="composer"
        :channel-name="activeChannel?.name ?? 'canal'"
        :sending="chat.sending"
        :disabled="chat.loading || !hasChannel"
        :reply-to="replyTo"
        :typing-users="chat.typingEntries"
        @send="onSend"
        @typing="onTyping"
        @cancel-reply="replyTo = null"
      />
    </main>

    <MemberList
      v-if="showMembers && hasGuilds && hasChannel"
      :groups="members.groups"
      :loading="members.loading"
      :error="members.error"
      :guild-id="servers.activeGuildId"
      :my-role="servers.activeRole"
      :current-user-id="auth.user?.id ?? ''"
      :can-manage-roles="canManageRoles"
      :is-owner="isOwner"
      :busy="memberActionBusy"
      @transfer="onRequestTransfer"
      @set-role="onSetRole"
    />

    <Modal
      :open="showCreateGuild"
      title="Criar servidor"
      description="Servidores são o espaço onde seus canais e sua comunidade vivem."
      @close="showCreateGuild = false"
    >
      <CreateGuildForm
        :loading="servers.creating"
        :server-error="servers.error"
        @submit="onCreateGuild"
      />
    </Modal>

    <Modal
      :open="showCreateChannel"
      title="Criar canal"
      :description="servers.server ? `Novo canal em ${servers.server.name}.` : 'Escolha o tipo e o nome do canal.'"
      @close="showCreateChannel = false"
    >
      <CreateChannelForm
        :loading="servers.creatingChannel"
        :server-error="servers.error"
        @submit="onCreateChannel"
      />
    </Modal>

    <Modal
      :open="drawer === 'channels'"
      title="Canais"
      side="left"
      @close="drawer = null"
    >
      <ChannelSidebar
        flush
        :server="servers.server"
        :active-channel-id="servers.activeChannelId"
        :loading="servers.loading"
        :guild-id="servers.activeGuildId"
        :can-share="canInvite"
        :can-manage="canManage"
        :voice-participants="call.participantsByChannel"
        @select="onSelectChannel"
        @join-voice="onJoinVoice"
        @create-channel="openCreateChannel"
      />
    </Modal>

    <Modal
      :open="drawer === 'members'"
      title="Membros"
      side="right"
      @close="drawer = null"
    >
      <MemberList
        flush
        :groups="members.groups"
        :loading="members.loading"
        :error="members.error"
        :guild-id="servers.activeGuildId"
        :my-role="servers.activeRole"
        :current-user-id="auth.user?.id ?? ''"
        :can-manage-roles="canManageRoles"
        :is-owner="isOwner"
        :busy="memberActionBusy"
        @transfer="onRequestTransfer"
        @set-role="onSetRole"
      />
    </Modal>

    <VoiceLobby
      :open="Boolean(pendingCallChannelId)"
      :channel-name="lobbyChannelName"
      :participants="lobbyParticipants"
      :error="lobbyError"
      :entering="enteringCall"
      @close="pendingCallChannelId = null"
      @join="onEnterCall"
    />

    <template v-if="callActive">
      <CallOverlay
        v-if="callFullscreen"
        mode="fullscreen"
        :guild-id="call.guildId"
        :channel-id="call.channelId"
        :channel-name="callChannelName"
        :guild-name="callGuildName"
        @minimize="callFullscreen = false"
      />
      <CallOverlay
        v-else
        mode="dock"
        :guild-id="call.guildId"
        :channel-id="call.channelId"
        :channel-name="callChannelName"
        :guild-name="callGuildName"
        @expand="callFullscreen = true"
      />
    </template>

    <Modal
      :open="Boolean(transferTarget)"
      title="Transferir propriedade"
      :description="
        transferTarget
          ? `Tornar ${transferTarget.name} o novo dono do servidor.`
          : undefined
      "
      @close="closeTransferModal"
    >
      <div class="text-muted-foreground space-y-3 text-sm">
        <p>
          Esta ação não pode ser desfeita por você:
          <strong class="text-foreground">{{ transferTarget?.name }}</strong>
          passa a ser o dono e poderá promover ou remover membros, editar e apagar o servidor.
        </p>
        <p>
          Você continuará no servidor como
          <strong class="text-foreground">Administrador</strong>.
        </p>
      </div>
      <template #footer>
        <Button variant="outline" :disabled="memberActionBusy" @click="closeTransferModal">
          Cancelar
        </Button>
        <Button variant="danger" :loading="memberActionBusy" @click="confirmTransfer">
          Transferir propriedade
        </Button>
      </template>
    </Modal>

    <div
      v-if="memberFeedback"
      class="bg-card fixed right-4 bottom-4 z-50 max-w-sm rounded-xl border px-4 py-3 text-sm shadow-lg"
      :class="
        memberFeedback.kind === 'success'
          ? 'border-border text-foreground'
          : 'border-destructive/40 text-destructive'
      "
      role="status"
      aria-live="polite"
    >
      {{ memberFeedback.text }}
    </div>
  </div>
</template>
