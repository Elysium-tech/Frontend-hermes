<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useEventListener, useIntervalFn } from '@vueuse/core'
import {
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  Loader2,
  Maximize2,
  MessageSquare,
  Mic,
  MicOff,
  Minimize2,
  MonitorOff,
  MonitorUp,
  Phone,
  PhoneOff,
  PictureInPicture2,
  Video,
  VideoOff,
  Volume2,
  VolumeX,
} from '@lucide/vue'
import Avatar from '@/shared/components/ui/Avatar.vue'
import Button from '@/shared/components/ui/Button.vue'
import CallPipWindow from '@/features/calls/components/CallPipWindow.vue'
import RemotePeerTile from '@/features/calls/components/RemotePeerTile.vue'
import StreamVideo from '@/features/calls/components/StreamVideo.vue'
import CallChat from '@/features/calls/components/CallChat.vue'
import { useCallPip } from '@/features/calls/services/useCallPip'
import { isNativePip } from '@/features/calls/services/useNativeCallNotification'
import { selectPipTarget } from '@/features/calls/services/pip-target'
import CallAudioMixer from '@/features/calls/components/CallAudioMixer.vue'
import { vTooltip } from '@/shared/components/ui/tooltip'
import { toggleUiSounds, uiSoundsEnabled } from '@/shared/services/sound-effects'
import { useCallStore } from '@/features/calls/state/useCallStore'
import { useAuthStore } from '@/features/auth/state/useAuthStore'
import { useMembersStore } from '@/features/members/state/useMembersStore'
import { userColor } from '@/shared/utils/user-color'

const props = withDefaults(
  defineProps<{
    guildId: string
    channelId: string
    channelName?: string
    guildName?: string
    mode?: 'fullscreen' | 'dock'
  }>(),
  { mode: 'fullscreen' },
)

const emit = defineEmits<{
  (e: 'minimize'): void
  (e: 'expand'): void
}>()

const call = useCallStore()
const auth = useAuthStore()
const members = useMembersStore()
const startedAt = ref(0)
const now = ref(Date.now())
const showChat = ref(false)
const collapsed = ref(false)
const focusedUserId = ref<string | null>(null)
const showFocusedFaceCam = ref(false)
const focusedVideoRef = ref<InstanceType<typeof StreamVideo> | null>(null)
const localVideoRef = ref<InstanceType<typeof StreamVideo> | null>(null)

const { canUsePip, isPipOpen, pipContainer, togglePip, closePip } = useCallPip()

const soundsOn = computed(() => uiSoundsEnabled.value)

function onToggleSounds() {
  toggleUiSounds()
}

const isDock = computed(() => props.mode === 'dock')
const displayName = computed(() => auth.displayName || 'Você')
const remoteParticipants = computed(() => call.remoteParticipants)
const canShareScreen = computed(() => Boolean(navigator.mediaDevices?.getDisplayMedia))
const participantCount = computed(() => call.participants.length)
const localPreviewStream = computed(() => (call.sharing ? call.screenStream : call.localStream))
const roomParticipants = computed(() => call.participantsForChannel(props.channelId))
const remoteSharers = computed(() =>
  call.sharingPeers.filter((id) => remoteParticipants.value.includes(id)),
)

const phaseLabel = computed(() => {
  switch (call.phase) {
    case 'idle':
      return 'Pronto para entrar'
    case 'connecting':
      return 'Conectando'
    case 'active':
      return 'Em chamada'
    default:
      return 'Encerrada'
  }
})

const elapsed = computed(() => {
  if (!startedAt.value) return '00:00'
  const total = Math.max(0, Math.floor((now.value - startedAt.value) / 1000))
  const minutes = String(Math.floor(total / 60)).padStart(2, '0')
  const seconds = String(total % 60).padStart(2, '0')
  return `${minutes}:${seconds}`
})

const memberNames = computed(
  () =>
    new Map(
      members.groups
        .flatMap((group) => group.members)
        .map((member) => [member.id, member.name]),
    ),
)
const memberColors = computed(
  () =>
    new Map(
      members.groups
        .flatMap((group) => group.members)
        .map((member) => [member.id, member.color ?? null]),
    ),
)
const memberAvatars = computed(
  () =>
    new Map(
      members.groups
        .flatMap((group) => group.members)
        .map((member) => [member.id, member.avatarUrl ?? null]),
    ),
)

function avatarOf(userId: string): string | null {
  if (!userId) return null
  if (userId === call.selfId) return auth.user?.avatarUrl ?? null
  const profile = roomParticipants.value.find((participant) => participant.userId === userId)
  if (profile?.avatarUrl) return profile.avatarUrl
  return memberAvatars.value.get(userId) ?? null
}

function rawColorOf(userId: string): string | null {
  if (!userId) return null
  if (userId === call.selfId) return auth.user?.nameColor ?? null
  const profile = roomParticipants.value.find((participant) => participant.userId === userId)
  if (profile) return profile.color ?? null
  return memberColors.value.get(userId) ?? null
}

function colorOf(userId: string): string {
  return userColor(userId || nameOf(userId), rawColorOf(userId))
}

function nameOf(userId: string): string {
  if (!userId) return 'Participante'
  if (userId === call.selfId) return displayName.value
  const profile = roomParticipants.value.find((participant) => participant.userId === userId)
  return (
    profile?.displayName ||
    profile?.username ||
    memberNames.value.get(userId) ||
    userId.slice(0, 8)
  )
}

const focusedStream = computed<MediaStream | null>(() => {
  const id = focusedUserId.value
  if (!id) return null
  if (id === call.selfId) return call.screenStream
  return call.remoteScreenStreams[id] ?? call.remoteStreams[id] ?? null
})
const focusedCameraStream = computed<MediaStream | null>(() => {
  const id = focusedUserId.value
  if (!id) return null
  if (id === call.selfId) return call.hasLocalCamera ? call.localStream : null
  const stream = call.remoteStreams[id]
  return stream?.getVideoTracks().length ? stream : null
})
const focusedName = computed(() => nameOf(focusedUserId.value ?? ''))
const focusedIsRemote = computed(
  () => Boolean(focusedUserId.value) && focusedUserId.value !== call.selfId,
)
const focusedHasPresentationAudio = computed(() =>
  Boolean(focusedUserId.value && call.hasPresentationAudio(focusedUserId.value)),
)
const focusedAudioPref = computed(() =>
  focusedUserId.value ? call.audioPref(focusedUserId.value) : null,
)
const focusedPresentationMuted = computed(
  () =>
    Boolean(focusedAudioPref.value?.presentationMuted) ||
    (focusedAudioPref.value?.presentationVolume ?? 1) <= 0,
)
const screenHasAudio = computed(() => Boolean(call.screenStream?.getAudioTracks().length))
const unreadLabel = computed(() =>
  call.callChatUnread > 99 ? '99+' : String(call.callChatUnread),
)

let noticeTimer: ReturnType<typeof setTimeout> | null = null
watch(
  () => call.callChatNotice,
  (notice) => {
    if (noticeTimer) {
      clearTimeout(noticeTimer)
      noticeTimer = null
    }
    if (!notice) return
    noticeTimer = setTimeout(() => {
      call.dismissCallChatNotice()
      noticeTimer = null
    }, 5000)
  },
)

function noticePreview(notice: { content: string; audioUrl?: string | null }): string {
  const text = notice.content?.trim()
  if (text) return text.length > 80 ? `${text.slice(0, 80)}…` : text
  return notice.audioUrl ? 'Mensagem de áudio' : 'Nova mensagem'
}

function toggleChat() {
  showChat.value = !showChat.value
}

function openChatFromNotice() {
  showChat.value = true
  call.markCallChatRead()
}

function onFocusedPresentationVolume(event: Event) {
  const id = focusedUserId.value
  if (!id) return
  const value = Number((event.target as HTMLInputElement).value)
  if (!Number.isFinite(value)) return
  call.setUserVolume(id, 'presentation', value / 100)
}

watch(
  [showChat, collapsed, isDock],
  ([open, isCollapsed, dock]) => {
    call.setCallChatOpen(open && (!dock || !isCollapsed))
  },
  { immediate: true },
)

const pipTarget = computed(() =>
  selectPipTarget({
    selfId: call.selfId,
    focusedUserId: focusedUserId.value,
    isSelfSharing: call.sharing,
    remoteParticipants: remoteParticipants.value,
    remoteSharers: remoteSharers.value,
    speaking: call.speaking,
  }),
)
const pipPresenterId = computed(() => pipTarget.value.targetUserId)
const pipIsScreenShare = computed(() => pipTarget.value.isScreenShare)
const pipIsSelfPresenting = computed(() => pipTarget.value.isSelfPresenting)
const pipPrimaryStream = computed<MediaStream | null>(() => {
  const id = pipPresenterId.value
  if (!id) return null
  if (pipIsScreenShare.value) {
    return call.remoteScreenStreams[id] ?? call.remoteStreams[id] ?? null
  }
  if (pipIsSelfPresenting.value && id === call.selfId) {
    return null
  }
  return id === call.selfId ? call.localStream : (call.remoteStreams[id] ?? null)
})
const pipCameraStream = computed<MediaStream | null>(() => {
  const id = pipPresenterId.value
  if (!id || id === call.selfId) return null
  return call.remoteStreams[id] ?? null
})

function handleTogglePip() {
  const fallbackEl = focusedVideoRef.value?.videoEl ?? localVideoRef.value?.videoEl ?? null
  void togglePip(fallbackEl)
}

function handleReturnFromPip() {
  closePip()
  if (typeof window !== 'undefined') window.focus()
}

useIntervalFn(() => (now.value = Date.now()), 1000)

watch(
  () => call.phase,
  (phase) => {
    if (phase === 'active' && !startedAt.value) startedAt.value = Date.now()
    if (phase === 'idle' || phase === 'ended') {
      startedAt.value = 0
      focusedUserId.value = null
      collapsed.value = false
      closePip()
      showChat.value = false
    }
  },
)

watch(
  [() => call.sharing, () => call.sharingPeers, focusedUserId, () => call.phase],
  () => {
    const id = focusedUserId.value
    if (!id) return
    const stillSharing =
      call.phase === 'active' &&
      (id === call.selfId ? call.sharing : call.isSharing(id))
    if (!stillSharing) focusedUserId.value = null
  },
)

useEventListener(document, 'keydown', (event) => {
  if (event.key !== 'Escape') return
  if (document.querySelector('dialog[open]')) return
  if (focusedUserId.value) {
    focusedUserId.value = null
    return
  }
  if (showChat.value) {
    showChat.value = false
    return
  }
  if (!isDock.value) emit('minimize')
})

async function handleStart() {
  await call.start(props.guildId, props.channelId)
}

function handleEnd() {
  call.end()
}

function handleCancel() {
  call.end()
  call.reset()
  if (!isDock.value) emit('minimize')
}

function handleMinimize() {
  emit('minimize')
}

onMounted(() => {
  if (!members.groups.length) void members.load(props.channelId)
  void call.loadGuildParticipants(props.guildId)
})

onBeforeUnmount(() => {
  if (noticeTimer) clearTimeout(noticeTimer)
  call.setCallChatOpen(false)
})
</script>

<template>
  <div
    v-if="!isDock || call.phase === 'active' || call.phase === 'connecting'"
    :class="
      isDock
        ? 'dark fixed right-4 bottom-4 z-40 flex max-h-[80vh] w-[min(24rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-2xl border border-white/10 bg-neutral-950 text-white shadow-2xl'
        : 'dark fixed inset-0 z-50 flex flex-col bg-neutral-950 text-white'
    "
  >
    <header
      :class="
        isDock
          ? 'flex shrink-0 items-center justify-between gap-2 border-b border-white/10 px-3 py-2'
          : 'flex items-center justify-between gap-4 border-b border-white/10 px-4 py-3 sm:px-6'
      "
    >
      <div class="flex min-w-0 items-center gap-2">
        <button
          v-if="!isDock"
          type="button"
          class="focus-brand flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-neutral-300 transition hover:bg-white/10 hover:text-white"
          aria-label="Voltar ao servidor"
          v-tooltip="'Voltar ao servidor'"
          @click="handleMinimize"
        >
          <ArrowLeft class="h-5 w-5" />
        </button>
        <div class="min-w-0">
          <p
            v-if="!isDock"
            class="truncate text-[11px] font-semibold tracking-wide text-neutral-400 uppercase"
          >
            {{ guildName || 'Servidor' }}
          </p>
          <h1
            :class="
              isDock
                ? 'truncate text-sm font-bold'
                : 'truncate text-base font-bold sm:text-lg'
            "
          >
            #{{ channelName || 'chamada' }}
          </h1>
        </div>
      </div>
      <div class="flex shrink-0 items-center gap-1.5">
        <span
          v-if="call.phase === 'active'"
          class="rounded-full bg-white/10 px-2 py-0.5 text-[11px] font-semibold tabular-nums"
        >
          {{ elapsed }}
        </span>
        <span
          class="rounded-full px-2 py-0.5 text-[11px] font-semibold"
          :class="
            call.phase === 'active'
              ? 'bg-emerald-500/15 text-emerald-300'
              : 'bg-white/10 text-neutral-300'
          "
          aria-live="polite"
        >
          {{ phaseLabel }}
          <template v-if="call.phase === 'active'">
            · {{ participantCount }} {{ participantCount === 1 ? 'pessoa' : 'pessoas' }}
          </template>
        </span>
        <button
          v-if="call.phase === 'active' && canUsePip"
          type="button"
          class="focus-brand flex h-8 w-8 items-center justify-center rounded-lg text-neutral-300 transition hover:bg-white/10 hover:text-white"
          :class="isPipOpen && 'bg-white/10 text-emerald-300'"
          :aria-label="isPipOpen ? 'Fechar miniplayer' : 'Abrir miniplayer sobreposto'"
          :aria-pressed="isPipOpen"
          :title="isPipOpen ? 'Fechar miniplayer' : 'Miniplayer sobreposto'"
          @click="handleTogglePip"
        >
          <PictureInPicture2 class="h-4 w-4" />
        </button>
        <button
          v-if="call.phase === 'active'"
          type="button"
          class="focus-brand flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg transition hover:bg-white/10 hover:text-white"
          :class="soundsOn ? 'text-neutral-300' : 'text-neutral-500'"
          :aria-label="soundsOn ? 'Desativar sons da chamada' : 'Ativar sons da chamada'"
          :aria-pressed="soundsOn"
          v-tooltip="soundsOn ? 'Desativar sons da chamada' : 'Ativar sons da chamada'"
          @click="onToggleSounds"
        >
          <Volume2 v-if="soundsOn" class="h-4 w-4" />
          <VolumeX v-else class="h-4 w-4" />
        </button>
        <span v-if="call.phase === 'active'" class="relative inline-flex">
          <button
            type="button"
            class="focus-brand flex h-8 w-8 items-center justify-center rounded-lg text-neutral-300 transition hover:bg-white/10 hover:text-white"
            :class="showChat && 'bg-white/10 text-white'"
            :aria-label="
              showChat
                ? 'Fechar chat da chamada'
                : call.callChatUnread > 0
                  ? `Abrir chat da chamada (${call.callChatUnread} não ${call.callChatUnread === 1 ? 'lida' : 'lidas'})`
                  : 'Abrir chat da chamada'
            "
            :aria-pressed="showChat"
            v-tooltip="'Chat da chamada'"
            @click="toggleChat"
          >
            <MessageSquare class="h-4 w-4" />
          </button>
          <span
            v-if="call.callChatUnread > 0"
            class="pointer-events-none absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-emerald-400 px-1 text-[10px] leading-none font-bold text-neutral-950"
            aria-hidden="true"
          >
            {{ unreadLabel }}
          </span>
        </span>
        <button
          v-if="isDock"
          type="button"
          class="focus-brand flex h-8 w-8 items-center justify-center rounded-lg text-neutral-300 transition hover:bg-white/10 hover:text-white"
          aria-label="Expandir chamada"
          v-tooltip="'Expandir chamada'"
          @click="emit('expand')"
        >
          <Maximize2 class="h-4 w-4" />
        </button>
        <button
          v-if="isDock && call.phase === 'active'"
          type="button"
          class="focus-brand flex h-8 w-8 items-center justify-center rounded-lg text-neutral-300 transition hover:bg-white/10 hover:text-white"
          :aria-label="collapsed ? 'Expandir painel' : 'Recolher painel'"
          v-tooltip="collapsed ? 'Expandir painel' : 'Recolher painel'"
          @click="collapsed = !collapsed"
        >
          <ChevronUp v-if="collapsed" class="h-4 w-4" />
          <ChevronDown v-else class="h-4 w-4" />
        </button>
      </div>
    </header>

    <template v-if="call.phase === 'idle' && !isDock">
      <main class="flex flex-1 flex-col items-center justify-center gap-4 overflow-y-auto px-4 py-6 sm:px-6">
        <div class="bg-brand-soft text-brand flex h-16 w-16 items-center justify-center rounded-2xl">
          <Phone class="h-7 w-7" />
        </div>
        <div class="max-w-md text-center">
          <h2 class="text-xl font-bold">Chamada em #{{ channelName || 'canal' }}</h2>
          <p class="mt-2 text-sm text-neutral-400">
            Entre para conversar por voz e vídeo. Você pode desligar a câmera e o microfone a
            qualquer momento.
          </p>
        </div>

        <div
          v-if="roomParticipants.length"
          class="w-full max-w-md rounded-xl border border-white/10 bg-white/5 p-3"
        >
          <p class="text-[11px] font-bold tracking-wide text-neutral-400 uppercase">
            Na chamada · {{ roomParticipants.length }}
          </p>
          <ul class="mt-2 space-y-1.5">
            <li
              v-for="participant in roomParticipants"
              :key="participant.userId"
              class="flex items-center gap-2"
            >
              <Avatar
                :src="participant.avatarUrl ?? undefined"
                :fallback="(participant.displayName || participant.username || '?').slice(0, 2).toUpperCase()"
                class="h-7 w-7 text-[10px]"
              />
              <span
                class="truncate text-sm font-semibold"
                :style="{ color: userColor(participant.userId, participant.color) }"
              >
                {{ participant.displayName || participant.username || 'Participante' }}
              </span>
            </li>
          </ul>
        </div>

        <div class="flex flex-wrap items-center justify-center gap-2">
          <Button size="lg" @click="handleStart">
            <Phone class="h-4 w-4" />
            Entrar na chamada
          </Button>
          <Button
            variant="ghost"
            size="lg"
            class="text-neutral-300 hover:text-white"
            @click="handleMinimize"
          >
            Voltar ao canal
          </Button>
        </div>
        <p v-if="call.mediaError" class="max-w-md text-center text-sm text-amber-300">
          {{ call.mediaError }}
        </p>
      </main>
    </template>

    <template v-else-if="call.phase === 'connecting'">
      <main
        :class="
          isDock
            ? 'flex flex-col items-center gap-2 px-4 py-3'
            : 'flex flex-1 flex-col items-center justify-center gap-4 overflow-y-auto px-4 py-6 sm:px-6'
        "
      >
        <Loader2 class="text-brand h-8 w-8 animate-spin" />
        <p class="text-sm text-neutral-300">
          {{ isDock ? 'Conectando...' : 'Preparando dispositivos e conectando...' }}
        </p>
        <Button
          variant="outline"
          size="sm"
          class="border-white/20 bg-transparent text-white hover:bg-white/10"
          @click="handleCancel"
        >
          Cancelar
        </Button>
        <p v-if="call.mediaError" class="max-w-md text-center text-sm text-amber-300">
          {{ call.mediaError }}
        </p>
      </main>
    </template>

    <template v-else-if="call.phase === 'active'">
      <div class="flex min-h-0 flex-1" :class="isDock ? 'flex-col' : 'flex-row'">
        <div
          v-if="!isDock || !collapsed"
          class="flex min-w-0 flex-1 flex-col items-center justify-center gap-3 overflow-y-auto"
          :class="isDock ? 'max-h-[50vh] px-2.5 py-2.5' : 'px-4 py-6 sm:px-6'"
        >
          <div
            v-if="isPipOpen"
            class="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs text-emerald-200"
          >
            <PictureInPicture2 class="h-3.5 w-3.5 text-emerald-400" />
            <span>Chamada em miniplayer sobreposto</span>
            <button
              type="button"
              class="font-semibold text-emerald-300 underline underline-offset-2 hover:text-white"
              @click="handleReturnFromPip"
            >
              Trazer de volta
            </button>
          </div>
          <div
            class="grid w-full gap-3"
            :class="
              isDock
                ? remoteParticipants.length
                  ? 'grid-cols-2 gap-2'
                  : 'grid-cols-1'
                : remoteParticipants.length
                  ? 'max-w-5xl sm:grid-cols-2'
                  : 'max-w-2xl'
            "
          >
            <div
              class="relative overflow-hidden rounded-xl bg-neutral-900 transition-shadow"
              :class="call.isSpeaking(call.selfId) ? 'ring-2 ring-emerald-400' : 'ring-1 ring-white/10'"
            >
              <StreamVideo
                ref="localVideoRef"
                :stream="localPreviewStream"
                muted
                class="aspect-video w-full"
                :class="[
                  call.sharing ? 'bg-black object-contain' : '-scale-x-100 object-cover',
                  !call.hasLocalVideo && 'opacity-0',
                ]"
              />
              <div
                v-if="call.sharing && call.hasLocalCamera"
                class="absolute right-2 bottom-2 z-10 w-24 overflow-hidden rounded-lg bg-neutral-900 shadow-2xl ring-1 ring-white/25 sm:w-28"
              >
                <StreamVideo
                  :stream="call.localStream"
                  muted
                  class="aspect-video w-full -scale-x-100 object-cover"
                />
              </div>
              <div
                v-if="!call.hasLocalVideo"
                class="absolute inset-0 flex flex-col items-center justify-center gap-2"
              >
                <Avatar
                  :src="auth.user?.avatarUrl ?? undefined"
                  :fallback="auth.initials || 'EU'"
                  class="h-20 w-20 text-2xl"
                />
                <p class="text-sm font-semibold" :style="{ color: colorOf(call.selfId || displayName) }">
                  {{ displayName }}
                </p>
              </div>
              <div
                class="absolute bottom-2 left-2 flex items-center gap-2 rounded-md bg-black/60 px-2 py-1 text-xs"
              >
                <MicOff v-if="!call.micOn" class="h-3.5 w-3.5 text-red-400" />
                <Mic v-else class="h-3.5 w-3.5" />
                <span class="font-semibold" :style="{ color: colorOf(call.selfId || displayName) }">
                  {{ displayName }}
                </span>
                <span class="text-neutral-400">(você)</span>
                <span v-if="call.sharing" class="text-emerald-400">· compartilhando</span>
              </div>
              <span
                v-if="call.sharing"
                class="absolute top-2 left-2 inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2 py-1 text-[11px] font-semibold text-emerald-300"
              >
                <MonitorUp class="h-3.5 w-3.5" />
                Apresentando
              </span>
              <button
                v-if="call.sharing"
                type="button"
                class="focus-brand absolute top-2 right-2 flex h-8 w-8 items-center justify-center rounded-lg bg-black/60 text-white transition hover:bg-black/80"
                aria-label="Ver sua tela em tela cheia"
                v-tooltip="'Focar sua tela'"
                @click="focusedUserId = call.selfId"
              >
                <Maximize2 class="h-4 w-4" />
              </button>
            </div>

            <RemotePeerTile
              v-for="id in remoteParticipants"
              :key="id"
              :user-id="id"
              :name="nameOf(id)"
              :color="rawColorOf(id)"
              :stream="call.remoteStreams[id]"
              :screen-stream="call.remoteScreenStreams[id]"
              :speaking="call.isSpeaking(id)"
              :sharing="call.isSharing(id)"
              @focus-share="focusedUserId = $event"
            />
          </div>

          <button
            v-if="remoteSharers.length && !focusedUserId"
            type="button"
            class="focus-brand inline-flex items-center gap-2 rounded-lg bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-300 transition hover:bg-emerald-500/25"
            @click="focusedUserId = remoteSharers[0]"
          >
            <MonitorUp class="h-4 w-4" />
            <span :style="{ color: colorOf(remoteSharers[0]) }">{{ nameOf(remoteSharers[0]) }}</span>
            está compartilhando — ver em tela cheia
            <Maximize2 class="h-3.5 w-3.5" />
          </button>

          <p v-if="!remoteParticipants.length" class="text-center text-xs text-neutral-400">
            Você é a primeira pessoa na chamada. Compartilhe o link do canal para chamar alguém.
          </p>
          <p
            v-if="call.sharing && !screenHasAudio"
            class="max-w-md text-center text-[11px] leading-snug text-amber-300/90"
          >
            Compartilhando sem áudio. Ao compartilhar, escolha uma aba e marque
            “Compartilhar áudio da aba”.
          </p>
          <p v-if="call.mediaError" class="text-center text-sm text-amber-300">
            {{ call.mediaError }}
          </p>
          <p v-if="call.error" class="text-center text-sm text-amber-300">{{ call.error }}</p>
        </div>

        <CallChat
          v-if="showChat && (!isDock || !collapsed)"
          :class="
            isDock
              ? 'max-h-56 shrink-0 border-t border-white/10'
              : 'w-80 shrink-0 border-l border-white/10'
          "
        />
      </div>
    </template>

    <template v-else-if="!isDock">
      <main class="flex flex-1 flex-col items-center justify-center gap-4 overflow-y-auto px-4 py-6 sm:px-6">
        <PhoneOff class="h-8 w-8 text-neutral-400" />
        <p class="text-sm text-neutral-300">Chamada encerrada.</p>
        <p v-if="call.error" class="max-w-md text-center text-sm text-amber-300">
          {{ call.error }}
        </p>
        <div class="flex flex-wrap items-center justify-center gap-2">
          <Button
            variant="outline"
            class="border-white/20 bg-transparent text-white hover:bg-white/10"
            @click="handleStart"
          >
            Tentar novamente
          </Button>
          <Button variant="ghost" class="text-neutral-300 hover:text-white" @click="handleMinimize">
            Voltar ao canal
          </Button>
        </div>
      </main>
    </template>

    <footer
      v-if="call.phase === 'active'"
      class="flex shrink-0 items-center justify-center border-t border-white/10"
      :class="isDock ? 'gap-2 px-3 py-2' : 'gap-3 px-6 py-4'"
    >
      <button
        type="button"
        class="focus-brand flex cursor-pointer items-center justify-center rounded-full bg-white/10 transition hover:bg-white/20"
        :class="[
          isDock ? 'h-10 w-10' : 'h-12 w-12',
          call.micOn
            ? 'bg-white/10 hover:bg-white/20'
            : 'bg-red-500/20 text-red-400 hover:bg-red-500/30',
        ]"
        :aria-label="call.micOn ? 'Desligar microfone' : 'Ligar microfone'"
        :aria-pressed="call.micOn"
        v-tooltip="call.micOn ? 'Desligar microfone' : 'Ligar microfone'"
        @click="call.toggleMic()"
      >
        <MicOff v-if="!call.micOn" class="h-5 w-5" />
        <Mic v-else class="h-5 w-5" />
      </button>
      <button
        type="button"
        class="focus-brand flex cursor-pointer items-center justify-center rounded-full bg-white/10 transition hover:bg-white/20"
        :class="[
          isDock ? 'h-10 w-10' : 'h-12 w-12',
          call.camOn
            ? 'bg-white/10 hover:bg-white/20'
            : 'bg-red-500/20 text-red-400 hover:bg-red-500/30',
        ]"
        :aria-label="call.camOn ? 'Desligar câmera' : 'Ligar câmera'"
        :aria-pressed="call.camOn"
        v-tooltip="call.camOn ? 'Desligar câmera' : 'Ligar câmera'"
        @click="call.toggleCam()"
      >
        <VideoOff v-if="!call.camOn" class="h-5 w-5" />
        <Video v-else class="h-5 w-5" />
      </button>
      <button
        v-if="canShareScreen"
        type="button"
        class="focus-brand flex cursor-pointer items-center justify-center rounded-full bg-white/10 transition hover:bg-white/20"
        :class="[isDock ? 'h-10 w-10' : 'h-12 w-12', call.sharing && 'bg-emerald-500/20 text-emerald-400']"
        :aria-label="call.sharing ? 'Parar compartilhamento de tela' : 'Compartilhar tela'"
        :aria-pressed="call.sharing"
        v-tooltip="call.sharing ? 'Parar compartilhamento' : 'Compartilhar tela'"
        @click="call.sharing ? call.stopScreenShare() : call.startScreenShare()"
      >
        <MonitorOff v-if="call.sharing" class="h-5 w-5" />
        <MonitorUp v-else class="h-5 w-5" />
      </button>
      <button
        type="button"
        class="focus-brand flex cursor-pointer items-center justify-center rounded-full bg-red-500 text-white transition hover:bg-red-600"
        :class="isDock ? 'h-10 w-10' : 'h-12 w-12'"
        aria-label="Encerrar chamada"
        v-tooltip="'Encerrar chamada'"
        @click="handleEnd"
      >
        <PhoneOff class="h-5 w-5" />
      </button>
    </footer>

    <CallAudioMixer v-if="call.phase === 'active'" />

    <button
      v-if="call.phase === 'active' && !showChat && call.callChatNotice"
      type="button"
      class="focus-brand absolute right-4 bottom-20 z-30 flex max-w-[min(20rem,calc(100vw-2rem))] items-center gap-2 rounded-xl border border-emerald-400/30 bg-neutral-900/95 px-3 py-2 text-left text-white shadow-2xl backdrop-blur transition hover:border-emerald-400/60"
      aria-label="Abrir chat da chamada com a nova mensagem"
      @click="openChatFromNotice"
    >
      <span class="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-300">
        <MessageSquare class="h-4 w-4" />
        <span
          v-if="call.callChatUnread > 0"
          class="absolute -top-1.5 -right-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-emerald-400 px-1 text-[9px] leading-none font-bold text-neutral-950"
        >
          {{ unreadLabel }}
        </span>
      </span>
      <span class="min-w-0">
        <span class="block truncate text-[11px] font-semibold text-emerald-300">
          Nova mensagem de {{ call.callChatNotice.displayName || call.callChatNotice.username || 'participante' }}
        </span>
        <span class="block truncate text-xs text-neutral-200">
          {{ noticePreview(call.callChatNotice) }}
        </span>
      </span>
    </button>

    <Teleport to="body">
      <div
        v-if="focusedUserId"
        class="dark fixed inset-0 z-[60] flex flex-col bg-black text-white"
      >
        <header class="flex shrink-0 items-center justify-between gap-3 border-b border-white/10 px-4 py-3">
          <div class="flex min-w-0 items-center gap-2">
            <MonitorUp class="h-4 w-4 shrink-0 text-emerald-400" />
            <p class="truncate text-sm font-semibold">
              <template v-if="focusedUserId === call.selfId">Sua tela</template>
              <template v-else>
                Tela de
                <span :style="{ color: colorOf(focusedUserId || focusedName) }">
                  {{ focusedName }}
                </span>
              </template>
            </p>
          </div>
          <div class="flex shrink-0 items-center gap-2">
            <div
              v-if="focusedIsRemote && focusedHasPresentationAudio && focusedAudioPref"
              class="flex items-center gap-2 rounded-lg bg-white/5 px-2 py-1"
            >
              <button
                type="button"
                class="focus-brand flex h-7 w-7 items-center justify-center rounded-md text-neutral-300 hover:bg-white/10 hover:text-white"
                :aria-label="
                  focusedPresentationMuted
                    ? `Reativar áudio da apresentação de ${focusedName}`
                    : `Silenciar áudio da apresentação de ${focusedName}`
                "
                v-tooltip="focusedPresentationMuted ? 'Reativar para mim' : 'Silenciar para mim'"
                @click="focusedUserId && call.toggleUserMuted(focusedUserId, 'presentation')"
              >
                <VolumeX v-if="focusedPresentationMuted" class="h-4 w-4 text-red-300" />
                <Volume2 v-else class="h-4 w-4" />
              </button>
              <input
                type="range"
                min="0"
                max="100"
                step="1"
                :value="Math.round(focusedAudioPref.presentationVolume * 100)"
                :aria-label="`Volume da apresentação de ${focusedName} (só para você)`"
                class="w-24 cursor-pointer accent-emerald-400"
                @input="onFocusedPresentationVolume"
              />
              <span class="w-8 text-right text-[10px] text-neutral-400 tabular-nums">
                {{
                  focusedPresentationMuted
                    ? 'Mudo'
                    : `${Math.round(focusedAudioPref.presentationVolume * 100)}%`
                }}
              </span>
            </div>
            <button
              v-if="focusedCameraStream"
              type="button"
              class="focus-brand flex h-10 w-10 items-center justify-center rounded-lg text-neutral-300 transition hover:bg-white/10 hover:text-white"
              :aria-label="showFocusedFaceCam ? 'Ocultar câmera do apresentador' : 'Mostrar câmera do apresentador'"
              v-tooltip="showFocusedFaceCam ? 'Ocultar câmera' : 'Mostrar câmera'"
              @click="showFocusedFaceCam = !showFocusedFaceCam"
            >
              <EyeOff v-if="showFocusedFaceCam" class="h-5 w-5" />
              <Eye v-else class="h-5 w-5" />
            </button>
            <button
              v-if="canUsePip"
              type="button"
              class="focus-brand flex h-10 w-10 items-center justify-center rounded-lg text-neutral-300 transition hover:bg-white/10 hover:text-white"
              :class="isPipOpen && 'bg-white/10 text-emerald-300'"
              :aria-label="isPipOpen ? 'Fechar miniplayer' : 'Abrir miniplayer sobreposto'"
              v-tooltip="isPipOpen ? 'Fechar miniplayer' : 'Miniplayer sobreposto'"
              @click="handleTogglePip"
            >
              <PictureInPicture2 class="h-5 w-5" />
            </button>
            <button
              type="button"
              class="focus-brand flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-neutral-300 transition hover:bg-white/10 hover:text-white"
              aria-label="Sair da tela cheia"
              v-tooltip="'Sair da tela cheia'"
              @click="focusedUserId = null"
            >
              <Minimize2 class="h-5 w-5" />
            </button>
          </div>
        </header>
        <div class="relative flex min-h-0 flex-1 items-center justify-center p-2">
          <StreamVideo
            v-if="focusedStream"
            ref="focusedVideoRef"
            :stream="focusedStream"
            muted
            class="h-full w-full object-contain"
          />
          <p v-else class="text-sm text-neutral-400">Aguardando o compartilhamento de tela...</p>

          <div
            v-if="focusedCameraStream && showFocusedFaceCam"
            class="absolute right-4 bottom-4 w-40 overflow-hidden rounded-xl bg-neutral-900 shadow-2xl ring-1 ring-white/20 sm:w-52"
          >
            <StreamVideo
              :stream="focusedCameraStream"
              muted
              class="aspect-video w-full object-cover"
            />
            <div class="bg-black/60 px-2 py-1 text-[11px] font-semibold">
              <span :style="{ color: colorOf(focusedUserId || focusedName) }">
                {{ focusedName }}
              </span>
            </div>
          </div>
        </div>
        <p class="shrink-0 border-t border-white/10 px-4 py-2 text-center text-[11px] text-neutral-500">
          Pressione Esc para sair da tela cheia
        </p>
      </div>
    </Teleport>

    <Teleport v-if="pipContainer" :to="pipContainer">
      <CallPipWindow
        :channel-name="channelName"
        :primary-stream="pipPrimaryStream"
        :camera-stream="pipCameraStream"
        :presenter-name="nameOf(pipPresenterId)"
        :presenter-color="colorOf(pipPresenterId)"
        :presenter-avatar="avatarOf(pipPresenterId)"
        :is-screen-share="pipIsScreenShare"
        :is-self="pipPresenterId === call.selfId"
        :is-self-presenting="pipIsSelfPresenting"
        @return-to-call="handleReturnFromPip"
        @end-call="handleEnd"
        @stop-share="call.stopScreenShare()"
      />
    </Teleport>

    <Teleport v-if="isNativePip && call.isActive" to="body">
      <div class="fixed inset-0 z-[9999] bg-neutral-950">
        <CallPipWindow
          :channel-name="channelName"
          :primary-stream="pipPrimaryStream"
          :camera-stream="pipCameraStream"
          :presenter-name="nameOf(pipPresenterId)"
          :presenter-color="colorOf(pipPresenterId)"
          :presenter-avatar="avatarOf(pipPresenterId)"
          :is-screen-share="pipIsScreenShare"
          :is-self="pipPresenterId === call.selfId"
          :is-self-presenting="pipIsSelfPresenting"
          hide-controls
          @return-to-call="handleReturnFromPip"
          @end-call="handleEnd"
          @stop-share="call.stopScreenShare()"
        />
      </div>
    </Teleport>
  </div>
</template>
