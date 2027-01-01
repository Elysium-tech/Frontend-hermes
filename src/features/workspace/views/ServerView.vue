<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useMediaQuery } from '@vueuse/core'
import { Hash, MessageSquare, Pencil, Plus, Trash2 } from '@lucide/vue'
import GuildRail from '@/features/servers/components/GuildRail.vue'
import ChannelSidebar from '@/features/servers/components/ChannelSidebar.vue'
import CreateGuildForm from '@/features/servers/components/CreateGuildForm.vue'
import GuildIconField from '@/features/servers/components/GuildIconField.vue'
import CreateChannelForm from '@/features/servers/components/CreateChannelForm.vue'
import {
  GUILD_PERMISSIONS,
  isValidGuildIconUrl,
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
import ContextMenu, { type ContextMenuItem } from '@/shared/components/ui/ContextMenu.vue'
import Input from '@/shared/components/ui/Input.vue'
import Card from '@/shared/components/ui/Card.vue'
import Button from '@/shared/components/ui/Button.vue'
import EmptyState from '@/shared/components/ui/EmptyState.vue'
import HermesLogo from '@/shared/components/HermesLogo.vue'
import { useServersStore } from '@/features/servers/state/useServersStore'
import { useChatStore } from '@/features/chat/state/useChatStore'
import { useMembersStore } from '@/features/members/state/useMembersStore'
import { useAuthStore } from '@/features/auth/state/useAuthStore'
import { useNotifications } from '@/features/notifications/services/useNotifications'
import { useNativeCallNotification } from '@/features/calls/services/useNativeCallNotification'
import type { AudioAttachment } from '@/shared/types/audio'
import type { MediaAttachmentPayload } from '@/features/chat/services/media-upload'
import { DEFAULT_DOCUMENT_TITLE, formatDocumentTitle } from '@/shared/utils/document-title'
import { animateFlipFromRect } from '@/shared/motion'
import { ROUTES } from '@/shared/constants/routes'

const props = defineProps<{ serverSlug?: string; channelId?: string }>()

const route = useRoute()
const router = useRouter()
const servers = useServersStore()
const chat = useChatStore()
const members = useMembersStore()
const auth = useAuthStore()
const call = useCallStore()
const notifications = useNotifications()

const isDesktop = useMediaQuery('(min-width: 1024px)')
const showMembers = ref(true)
const drawer = ref<'channels' | 'members' | null>(null)
const showCreateGuild = ref(false)
const showCreateChannel = ref(false)
const replyTo = ref<{
  messageId: string
  author: string
  excerpt: string
  avatar?: string
  color?: string | null
} | null>(null)
const composer = ref<{ focus: () => void } | null>(null)
const initializing = ref(true)
const pendingCallChannelId = ref<string | null>(null)
const enteringCall = ref(false)
const callFullscreen = ref(false)

/**
 * Alterna entre o PiP (dock) e a chamada em tela cheia com um FLIP suave.
 * O helper compartilhado concentra duração/easing/reduced-motion (docs/MOTION.md).
 */
async function setCallFullscreen(next: boolean) {
  if (callFullscreen.value === next) return
  const previous = document.querySelector<HTMLElement>('.call-surface')
  const first = previous?.getBoundingClientRect() ?? null
  callFullscreen.value = next
  await nextTick()
  if (!first) return
  const surface = document.querySelector<HTMLElement>('.call-surface')
  if (surface) animateFlipFromRect(first, surface, { opacityFrom: 0.85 })
}

const routeServerSlug = computed(
  () =>
    (props.serverSlug as string | undefined) ??
    (route.params.serverSlug as string | undefined),
)
const routeChannelId = computed(
  () => (props.channelId as string | undefined) ?? (route.params.channelId as string | undefined),
)

const hasGuilds = computed(() => servers.rawGuilds.length > 0)
const hasChannel = computed(() => Boolean(servers.activeChannelId))
const canManage = computed(() => servers.can(GUILD_PERMISSIONS.channelCreate))
const canEditGuild = computed(() => servers.can(GUILD_PERMISSIONS.guildUpdate))
const canDeleteGuild = computed(() => servers.can(GUILD_PERMISSIONS.guildDelete))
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

const totalUnreadCount = computed(() =>
  servers.rawGuilds.reduce(
    (total, guild) =>
      total + guild.channels.reduce((sum, channel) => sum + (channel.unreadCount ?? 0), 0),
    0,
  ),
)
const pageTitle = computed(() =>
  formatDocumentTitle({
    unreadCount: totalUnreadCount.value,
    channelName: activeChannel.value?.name,
    guildName: servers.activeGuild?.name,
  }),
)

watch(
  pageTitle,
  (title) => {
    if (typeof document !== 'undefined') document.title = title
  },
  { immediate: true },
)
const membersOpen = computed(() =>
  isDesktop.value ? showMembers.value : drawer.value === 'members',
)
const callActive = computed(() => call.isActive || call.isBusy)

useNativeCallNotification({
  channelName: computed(() => activeChannel.value?.name ?? 'Chamada de voz'),
  guildName: computed(() => servers.server?.name ?? 'Hermes'),
})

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

function isChatWindowActive(): boolean {
  if (typeof document === 'undefined') return true
  return document.visibilityState === 'visible' && document.hasFocus()
}

function markActiveChannelRead() {
  const channelId = chat.activeChannelId
  if (!channelId || !isChatWindowActive()) return
  void servers.markChannelRead(channelId, chat.messages.at(-1)?.id)
}

async function activate(guildId: string, channelId: string) {
  servers.selectGuild(guildId)
  servers.selectChannel(channelId)
  void call.loadGuildParticipants(guildId)
  if (!channelId) return
  await Promise.all([chat.setActive(channelId), members.load(channelId)])
  markActiveChannelRead()
}

function serverPath(guildIdentifier?: string, channelId?: string): string {
  const slug = guildIdentifier ? servers.slugForGuild(guildIdentifier) : ''
  return ROUTES.server(slug || guildIdentifier, channelId || undefined)
}

function currentServerPath(): string {
  return ROUTES.server(routeServerSlug.value, routeChannelId.value || undefined)
}

function redirectToCanonical(resolved: { guildId: string; channelId: string }): boolean {
  const target = serverPath(resolved.guildId, resolved.channelId)
  if (target === currentServerPath()) return false
  void router.replace(target)
  return true
}

function resolveOrRedirect(): { guildId: string; channelId: string } | null {
  const resolved = servers.resolveIds(routeServerSlug.value, routeChannelId.value)
  if (!resolved) return null
  redirectToCanonical(resolved)
  return resolved
}

async function init() {
  notifications.initNotifications(router)
  servers.bindRealtime()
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
  document.addEventListener('visibilitychange', markActiveChannelRead)
  window.addEventListener('focus', markActiveChannelRead)
  void init()
})

onBeforeUnmount(() => {
  unbindGuildEvents?.()
  unbindGuildEvents = null
  document.removeEventListener('visibilitychange', markActiveChannelRead)
  window.removeEventListener('focus', markActiveChannelRead)
  if (typeof document !== 'undefined') document.title = DEFAULT_DOCUMENT_TITLE
  if (feedbackTimer) clearTimeout(feedbackTimer)
})

watch(
  [() => chat.activeChannelId, () => chat.messages.at(-1)?.id],
  ([channelId]) => {
    if (!channelId) return
    markActiveChannelRead()
  },
)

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

watch([routeServerSlug, routeChannelId], async () => {
  drawer.value = null
  if (initializing.value || !servers.rawGuilds.length) return
  const resolved = servers.resolveIds(routeServerSlug.value, routeChannelId.value)
  if (!resolved) return
  if (redirectToCanonical(resolved)) return
  if (resolved.guildId === servers.activeGuildId && resolved.channelId === chat.activeChannelId) return
  await activate(resolved.guildId, resolved.channelId)
})

watch(
  () => [servers.activeGuildId, servers.activeChannelId, servers.activeGuild?.slug],
  ([guildId, channelId]) => {
    if (initializing.value) return
    if (!guildId) {
      if (routeServerSlug.value) void router.replace('/servers')
      return
    }
    const target = serverPath(guildId, channelId)
    if (target !== currentServerPath()) {
      void router.replace(target)
    }
  },
)

function onSelectChannel(id: string) {
  drawer.value = null
  if (id === chat.activeChannelId) return
  router.push(serverPath(servers.activeGuildId, id))
}

function onSelectGuild(id: string) {
  drawer.value = null
  if (id === servers.activeGuildId) return
  router.push(serverPath(id, servers.firstChannelOf(id)))
}

function openCallLobby(channelId: string) {
  if (!channelId || !servers.activeGuildId) return
  if (
    (call.isActive || call.isBusy) &&
    call.guildId === servers.activeGuildId &&
    call.channelId === channelId
  ) {
    void setCallFullscreen(true)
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
  const replyId = replyTo.value?.messageId ?? null
  replyTo.value = null
  await chat.sendActive(content, replyId)
}

async function onSendAudio(payload: {
  audio: AudioAttachment
  caption: string
  attachments: MediaAttachmentPayload[]
}) {
  const replyId = replyTo.value?.messageId ?? null
  replyTo.value = null
  await chat.send(
    payload.caption,
    chat.activeChannelId,
    payload.audio,
    replyId,
    payload.attachments,
  )
}

async function onSendMedia(payload: {
  attachments: MediaAttachmentPayload[]
  caption: string
}) {
  const replyId = replyTo.value?.messageId ?? null
  replyTo.value = null
  await chat.sendMedia(payload.attachments, payload.caption, chat.activeChannelId, replyId)
}

function onReply(payload: {
  messageId: string
  author: string
  excerpt: string
  avatar?: string
  color?: string | null
}) {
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
  router.push(serverPath(dto.slug || dto.id, dto.channels[0]?.id))
}

async function onCreateChannel(input: CreateChannelInput) {
  if (!servers.activeGuildId) return
  const channel = await servers.createChannel(servers.activeGuildId, input)
  if (!channel) return
  showCreateChannel.value = false
  router.push(serverPath(servers.activeGuildId, channel.id))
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

const contextMenu = ref<{ open: boolean; x: number; y: number; items: ContextMenuItem[] }>({
  open: false,
  x: 0,
  y: 0,
  items: [],
})

const editingGuild = ref<{
  id: string
  name: string
  slug: string
  description: string
  iconUrl: string
} | null>(null)
const deletingGuild = ref<{ id: string; name: string } | null>(null)
const editingChannel = ref<{ id: string; name: string; topic: string } | null>(null)
const deletingChannel = ref<{ id: string; name: string } | null>(null)
const mutating = ref(false)
const mutationError = ref('')

function openEditGuild(guildId: string) {
  const g = servers.rawGuilds.find((item) => item.id === guildId)
  if (!g) return
  mutationError.value = ''
  editingGuild.value = {
    id: g.id,
    name: g.name,
    slug: g.slug,
    description: g.description ?? '',
    iconUrl: g.iconUrl ?? '',
  }
}

async function saveEditGuild() {
  if (!editingGuild.value || mutating.value) return
  const rawIcon = editingGuild.value.iconUrl.trim()
  if (rawIcon && !isValidGuildIconUrl(rawIcon)) {
    mutationError.value = 'Informe uma URL http:// ou https:// válida para a imagem do servidor.'
    return
  }
  mutating.value = true
  mutationError.value = ''
  const ok = await servers.updateGuild(editingGuild.value.id, {
    name: editingGuild.value.name.trim(),
    slug: editingGuild.value.slug.trim(),
    description: editingGuild.value.description.trim() || undefined,
    iconUrl: rawIcon || null,
  })
  mutating.value = false
  if (!ok) {
    mutationError.value = servers.error || 'Erro ao atualizar servidor'
    return
  }
  editingGuild.value = null
  if (servers.activeGuildId) {
    const target = serverPath(servers.activeGuildId, servers.activeChannelId)
    if (target !== currentServerPath()) void router.replace(target)
  }
}

function openDeleteGuild(guildId: string) {
  const g = servers.rawGuilds.find((item) => item.id === guildId)
  if (!g) return
  mutationError.value = ''
  deletingGuild.value = { id: g.id, name: g.name }
}

async function confirmDeleteGuild() {
  if (!deletingGuild.value || mutating.value) return
  mutating.value = true
  mutationError.value = ''
  const ok = await servers.deleteGuild(deletingGuild.value.id)
  mutating.value = false
  if (!ok) {
    mutationError.value = servers.error || 'Erro ao apagar servidor'
    return
  }
  deletingGuild.value = null
  if (servers.activeGuildId) {
    void router.replace(serverPath(servers.activeGuildId, servers.activeChannelId))
  } else {
    void router.replace('/servers')
  }
}

function openEditChannel(channelId: string) {
  const g = servers.rawGuilds.find((item) => item.id === servers.activeGuildId)
  const c = g?.channels.find((item) => item.id === channelId)
  if (!c) return
  mutationError.value = ''
  editingChannel.value = { id: c.id, name: c.name, topic: c.topic ?? '' }
}

async function saveEditChannel() {
  if (!editingChannel.value || mutating.value) return
  mutating.value = true
  mutationError.value = ''
  const ok = await servers.updateChannel(editingChannel.value.id, {
    name: editingChannel.value.name.trim(),
    topic: editingChannel.value.topic.trim() || undefined,
  })
  mutating.value = false
  if (!ok) {
    mutationError.value = servers.error || 'Erro ao atualizar canal'
    return
  }
  editingChannel.value = null
}

function openDeleteChannel(channelId: string) {
  const g = servers.rawGuilds.find((item) => item.id === servers.activeGuildId)
  const c = g?.channels.find((item) => item.id === channelId)
  if (!c) return
  mutationError.value = ''
  deletingChannel.value = { id: c.id, name: c.name }
}

async function confirmDeleteChannel() {
  if (!deletingChannel.value || mutating.value) return
  mutating.value = true
  mutationError.value = ''
  const ok = await servers.deleteChannel(deletingChannel.value.id)
  mutating.value = false
  if (!ok) {
    mutationError.value = servers.error || 'Erro ao apagar canal'
    return
  }
  deletingChannel.value = null
  if (servers.activeGuildId) {
    void router.replace(serverPath(servers.activeGuildId, servers.activeChannelId))
  }
}

function guildAllows(guildId: string, permission: string): boolean {
  const g = servers.rawGuilds.find((item) => item.id === guildId)
  if (!g) return false
  if (Array.isArray(g.permissions)) return g.permissions.includes(permission)
  return Boolean(g.ownerId) && g.ownerId === auth.user?.id
}

function onGuildContextMenu(guildId: string, event: MouseEvent) {
  const canEdit = guildAllows(guildId, GUILD_PERMISSIONS.guildUpdate)
  const canDelete = guildAllows(guildId, GUILD_PERMISSIONS.guildDelete)
  if (!canEdit && !canDelete) return
  const items: ContextMenuItem[] = []
  if (canEdit) {
    items.push({ label: 'Editar servidor', icon: Pencil, onSelect: () => openEditGuild(guildId) })
  }
  if (canDelete) {
    items.push({
      label: 'Apagar servidor',
      icon: Trash2,
      danger: true,
      onSelect: () => openDeleteGuild(guildId),
    })
  }
  contextMenu.value = { open: true, x: event.clientX, y: event.clientY, items }
}

function onChannelContextMenu(channelId: string, event: MouseEvent) {
  const canEdit = servers.can(GUILD_PERMISSIONS.channelUpdate)
  const canDelete = servers.can(GUILD_PERMISSIONS.channelDelete)
  if (!canEdit && !canDelete) return
  const items: ContextMenuItem[] = []
  if (canEdit) {
    items.push({ label: 'Editar canal', icon: Pencil, onSelect: () => openEditChannel(channelId) })
  }
  if (canDelete) {
    items.push({
      label: 'Apagar canal',
      icon: Trash2,
      danger: true,
      onSelect: () => openDeleteChannel(channelId),
    })
  }
  contextMenu.value = { open: true, x: event.clientX, y: event.clientY, items }
}
</script>

<template>
  <div class="bg-background text-foreground flex h-dvh overflow-hidden">
    <GuildRail
      :guilds="servers.guilds"
      :active-guild-id="servers.activeGuildId"
      @select="onSelectGuild"
      @create="showCreateGuild = true"
      @contextmenu="onGuildContextMenu"
    />

    <ChannelSidebar
      :server="servers.server"
      :active-channel-id="servers.activeChannelId"
      :loading="servers.loading"
      :guild-id="servers.activeGuildId"
      :can-share="canInvite"
      :can-manage="canManage"
      :can-edit-server="canEditGuild"
      :can-delete-server="canDeleteGuild"
      :voice-participants="call.participantsByChannel"
      @select="onSelectChannel"
      @join-voice="onJoinVoice"
      @create-channel="openCreateChannel"
      @edit-server="openEditGuild(servers.activeGuildId)"
      @delete-server="openDeleteGuild(servers.activeGuildId)"
      @channel-contextmenu="onChannelContextMenu"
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
        @send-audio="onSendAudio"
        @send-media="onSendMedia"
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
        :can-edit-server="canEditGuild"
        :can-delete-server="canDeleteGuild"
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
        @minimize="setCallFullscreen(false)"
      />
      <CallOverlay
        v-else
        mode="dock"
        :guild-id="call.guildId"
        :channel-id="call.channelId"
        :channel-name="callChannelName"
        :guild-name="callGuildName"
        @expand="setCallFullscreen(true)"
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

    <ContextMenu
      :open="contextMenu.open"
      :x="contextMenu.x"
      :y="contextMenu.y"
      :items="contextMenu.items"
      @close="contextMenu.open = false"
    />

    <Modal :open="Boolean(editingGuild)" title="Editar servidor" @close="editingGuild = null">
      <form v-if="editingGuild" class="space-y-4" @submit.prevent="saveEditGuild">
        <p class="text-muted-foreground text-xs">
          Altere o nome, o endereço e a descrição exibidos para todos os membros deste servidor.
        </p>
        <div class="space-y-1.5">
          <label for="edit-guild-name" class="text-foreground block text-xs font-semibold">
            Nome do servidor
          </label>
          <Input
            id="edit-guild-name"
            v-model="editingGuild.name"
            placeholder="Ex: Comunidade Hermes"
            required
            minlength="2"
            :maxlength="50"
          />
        </div>
        <div class="space-y-1.5">
          <label for="edit-guild-slug" class="text-foreground block text-xs font-semibold">
            Endereço do servidor
          </label>
          <Input
            id="edit-guild-slug"
            v-model="editingGuild.slug"
            placeholder="Ex: comunidade-hermes"
            required
            minlength="2"
            :maxlength="50"
            pattern="[a-z0-9]+(-[a-z0-9]+)*"
            autocomplete="off"
            spellcheck="false"
          />
          <p class="text-muted-foreground text-[11px]">
            Use letras minúsculas, números e hífens. Endereço: /servers/{{ editingGuild.slug }}
          </p>
        </div>
        <div class="space-y-1.5">
          <label for="edit-guild-desc" class="text-foreground block text-xs font-semibold">
            Descrição (opcional)
          </label>
          <Input
            id="edit-guild-desc"
            v-model="editingGuild.description"
            placeholder="Sobre o que é este servidor?"
            :maxlength="500"
          />
        </div>
        <GuildIconField
          v-model="editingGuild.iconUrl"
          :guild-name="editingGuild.name"
          input-id="edit-guild-icon-url"
        />
        <p v-if="mutationError" class="text-destructive text-sm">{{ mutationError }}</p>
        <div class="flex justify-end gap-2">
          <Button type="button" variant="ghost" @click="editingGuild = null">Cancelar</Button>
          <Button type="submit" :disabled="mutating">{{ mutating ? 'Salvando...' : 'Salvar' }}</Button>
        </div>
      </form>
    </Modal>

    <Modal :open="Boolean(deletingGuild)" title="Apagar servidor" @close="deletingGuild = null">
      <div v-if="deletingGuild" class="space-y-4">
        <p class="text-muted-foreground text-sm">
          Tem certeza que deseja apagar o servidor <strong class="text-foreground">{{ deletingGuild.name }}</strong>? Esta ação não pode ser desfeita.
        </p>
        <p v-if="mutationError" class="text-destructive text-sm">{{ mutationError }}</p>
        <div class="flex justify-end gap-2">
          <Button type="button" variant="ghost" @click="deletingGuild = null">Cancelar</Button>
          <Button type="button" variant="danger" :disabled="mutating" @click="confirmDeleteGuild">
            {{ mutating ? 'Apagando...' : 'Apagar servidor' }}
          </Button>
        </div>
      </div>
    </Modal>

    <Modal :open="Boolean(editingChannel)" title="Editar canal" @close="editingChannel = null">
      <form v-if="editingChannel" class="space-y-4" @submit.prevent="saveEditChannel">
        <p class="text-muted-foreground text-xs">
          Atualize o nome e o tópico exibido no cabeçalho deste canal.
        </p>
        <div class="space-y-1.5">
          <label for="edit-channel-name" class="text-foreground block text-xs font-semibold">
            Nome do canal
          </label>
          <Input
            id="edit-channel-name"
            v-model="editingChannel.name"
            placeholder="Ex: geral"
            required
            minlength="2"
            :maxlength="50"
          />
        </div>
        <div class="space-y-1.5">
          <label for="edit-channel-topic" class="text-foreground block text-xs font-semibold">
            Tópico (opcional)
          </label>
          <Input
            id="edit-channel-topic"
            v-model="editingChannel.topic"
            placeholder="Assunto ou regras do canal"
            :maxlength="500"
          />
        </div>
        <p v-if="mutationError" class="text-destructive text-sm">{{ mutationError }}</p>
        <div class="flex justify-end gap-2">
          <Button type="button" variant="ghost" @click="editingChannel = null">Cancelar</Button>
          <Button type="submit" :disabled="mutating">{{ mutating ? 'Salvando...' : 'Salvar' }}</Button>
        </div>
      </form>
    </Modal>

    <Modal :open="Boolean(deletingChannel)" title="Apagar canal" @close="deletingChannel = null">
      <div v-if="deletingChannel" class="space-y-4">
        <p class="text-muted-foreground text-sm">
          Tem certeza que deseja apagar o canal <strong class="text-foreground">#{{ deletingChannel.name }}</strong>? Esta ação não pode ser desfeita.
        </p>
        <p v-if="mutationError" class="text-destructive text-sm">{{ mutationError }}</p>
        <div class="flex justify-end gap-2">
          <Button type="button" variant="ghost" @click="deletingChannel = null">Cancelar</Button>
          <Button type="button" variant="danger" :disabled="mutating" @click="confirmDeleteChannel">
            {{ mutating ? 'Apagando...' : 'Apagar canal' }}
          </Button>
        </div>
      </div>
    </Modal>
  </div>
</template>
