<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useEventListener, useIntervalFn } from '@vueuse/core'
import {
  ArrowLeft,
  Loader2,
  Mic,
  MicOff,
  MonitorOff,
  MonitorUp,
  Phone,
  PhoneOff,
  Video,
  VideoOff,
} from '@lucide/vue'
import Avatar from '@/shared/components/ui/Avatar.vue'
import Button from '@/shared/components/ui/Button.vue'
import RemotePeerTile from '@/features/calls/components/RemotePeerTile.vue'
import { useCallStore } from '@/features/calls/state/useCallStore'
import { useAuthStore } from '@/features/auth/state/useAuthStore'
import { useMembersStore } from '@/features/members/state/useMembersStore'

const props = defineProps<{
  guildId: string
  channelId: string
  channelName?: string
  guildName?: string
}>()

const emit = defineEmits<{ (e: 'ended'): void }>()

const call = useCallStore()
const auth = useAuthStore()
const members = useMembersStore()
const localVideo = ref<HTMLVideoElement | null>(null)
const startedAt = ref(0)
const now = ref(Date.now())

const displayName = computed(() => auth.displayName || 'Você')
const remoteParticipants = computed(() => call.remoteParticipants)
const canShareScreen = computed(() => Boolean(navigator.mediaDevices?.getDisplayMedia))
const participantCount = computed(() => call.participants.length)

const phaseLabel = computed(() => {
  switch (call.phase) {
    case 'idle':
      return 'Pronto para entrar'
    case 'connecting':
      return 'Conectando'
    case 'active':
      return 'Ao vivo'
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

function nameOf(userId: string) {
  return memberNames.value.get(userId) ?? userId.slice(0, 8)
}

useIntervalFn(() => (now.value = Date.now()), 1000)

watch(
  () => call.phase,
  (phase) => {
    if (phase === 'active' && !startedAt.value) startedAt.value = Date.now()
    if (phase === 'idle' || phase === 'ended') startedAt.value = 0
  },
)

async function syncLocalPreview() {
  await nextTick()
  if (!localVideo.value) return
  localVideo.value.srcObject = call.sharing ? call.screenStream : call.localStream
}

watch(
  [() => call.phase, () => call.localStream, () => call.screenStream, () => call.sharing],
  syncLocalPreview,
)

async function handleStart() {
  await call.start(props.guildId, props.channelId)
  await syncLocalPreview()
}

function handleEnd() {
  call.end()
}

function handleClose() {
  if (call.phase === 'active' || call.phase === 'connecting') call.end()
  call.reset()
  emit('ended')
}

useEventListener(document, 'keydown', (event) => {
  if (event.key === 'Escape') handleClose()
})

onMounted(() => {
  if (!members.groups.length) void members.load(props.channelId)
})

onBeforeUnmount(() => {
  if (call.phase === 'active' || call.phase === 'connecting') call.end()
  call.reset()
})
</script>

<template>
  <div class="fixed inset-0 z-50 flex flex-col bg-neutral-950 text-white">
    <header class="flex items-center justify-between gap-4 border-b border-white/10 px-4 py-3 sm:px-6">
      <div class="flex min-w-0 items-center gap-3">
        <button
          type="button"
          class="focus-brand flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-neutral-300 transition hover:bg-white/10 hover:text-white"
          aria-label="Voltar ao canal"
          title="Voltar ao canal"
          @click="handleClose"
        >
          <ArrowLeft class="h-5 w-5" />
        </button>
        <div class="min-w-0">
          <p class="truncate text-[11px] font-semibold tracking-wide text-neutral-400 uppercase">
            {{ guildName || 'Servidor' }}
          </p>
          <h1 class="truncate text-base font-bold sm:text-lg">#{{ channelName || 'chamada' }}</h1>
        </div>
      </div>
      <div class="flex shrink-0 items-center gap-2">
        <span
          v-if="call.phase === 'active'"
          class="rounded-full bg-white/10 px-2.5 py-1 text-xs font-semibold tabular-nums"
        >
          {{ elapsed }}
        </span>
        <span
          class="rounded-full px-2.5 py-1 text-xs font-semibold"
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
      </div>
    </header>

    <main class="flex flex-1 flex-col items-center justify-center gap-4 overflow-y-auto px-4 py-6 sm:px-6">
      <template v-if="call.phase === 'idle'">
        <div class="flex h-16 w-16 items-center justify-center rounded-2xl bg-brand-soft text-brand">
          <Phone class="h-7 w-7" />
        </div>
        <div class="max-w-md text-center">
          <h2 class="text-xl font-bold">Chamada em #{{ channelName || 'canal' }}</h2>
          <p class="mt-2 text-sm text-neutral-400">
            Entre para conversar por voz e vídeo. Você pode desligar a câmera e o microfone a
            qualquer momento.
          </p>
        </div>
        <div class="flex flex-wrap items-center justify-center gap-2">
          <Button size="lg" @click="handleStart">
            <Phone class="h-4 w-4" />
            Entrar na chamada
          </Button>
          <Button variant="ghost" size="lg" class="text-neutral-300 hover:text-white" @click="handleClose">
            Voltar ao canal
          </Button>
        </div>
        <p v-if="call.mediaError" class="max-w-md text-center text-sm text-amber-300">
          {{ call.mediaError }}
        </p>
      </template>

      <template v-else-if="call.phase === 'connecting'">
        <Loader2 class="h-8 w-8 animate-spin text-brand" />
        <p class="text-sm text-neutral-300">Preparando dispositivos e conectando...</p>
        <Button variant="outline" size="sm" class="border-white/20 bg-transparent text-white hover:bg-white/10" @click="handleClose">
          Cancelar
        </Button>
        <p v-if="call.mediaError" class="max-w-md text-center text-sm text-amber-300">
          {{ call.mediaError }}
        </p>
      </template>

      <template v-else-if="call.phase === 'active'">
        <div
          class="grid w-full gap-3"
          :class="remoteParticipants.length ? 'max-w-5xl sm:grid-cols-2' : 'max-w-2xl'"
        >
          <div class="relative overflow-hidden rounded-xl bg-neutral-900 ring-1 ring-white/10">
            <video
              ref="localVideo"
              autoplay
              playsinline
              muted
              class="aspect-video w-full object-cover"
              :class="!call.hasLocalVideo && 'opacity-0'"
            />
            <div
              v-if="!call.hasLocalVideo"
              class="absolute inset-0 flex flex-col items-center justify-center gap-2"
            >
              <Avatar :fallback="auth.initials || 'EU'" class="h-20 w-20 text-2xl" />
              <p class="text-sm text-neutral-300">{{ displayName }}</p>
            </div>
            <div
              class="absolute bottom-2 left-2 flex items-center gap-2 rounded-md bg-black/60 px-2 py-1 text-xs"
            >
              <MicOff v-if="!call.micOn" class="h-3.5 w-3.5 text-red-400" />
              <Mic v-else class="h-3.5 w-3.5" />
              {{ displayName }}
              <span class="text-neutral-400">(você)</span>
              <span v-if="call.sharing" class="text-emerald-400">· compartilhando</span>
            </div>
          </div>

          <RemotePeerTile
            v-for="id in remoteParticipants"
            :key="id"
            :user-id="id"
            :name="nameOf(id)"
            :stream="call.remoteStreams[id]"
          />
        </div>

        <p v-if="!remoteParticipants.length" class="text-sm text-neutral-400">
          Você é a primeira pessoa na chamada. Compartilhe o link do canal para chamar alguém.
        </p>
        <p v-if="call.mediaError" class="text-center text-sm text-amber-300">{{ call.mediaError }}</p>
        <p v-if="call.error" class="text-center text-sm text-amber-300">{{ call.error }}</p>
      </template>

      <template v-else>
        <PhoneOff class="h-8 w-8 text-neutral-400" />
        <p class="text-sm text-neutral-300">Chamada encerrada.</p>
        <p v-if="call.error" class="max-w-md text-center text-sm text-amber-300">{{ call.error }}</p>
        <div class="flex flex-wrap items-center justify-center gap-2">
          <Button variant="outline" class="border-white/20 bg-transparent text-white hover:bg-white/10" @click="handleStart">
            Tentar novamente
          </Button>
          <Button variant="ghost" class="text-neutral-300 hover:text-white" @click="handleClose">
            Voltar ao canal
          </Button>
        </div>
      </template>
    </main>

    <footer
      v-if="call.phase === 'active'"
      class="flex items-center justify-center gap-3 border-t border-white/10 px-6 py-4"
    >
      <button
        type="button"
        class="focus-brand flex h-12 w-12 items-center justify-center rounded-full bg-white/10 transition hover:bg-white/20"
        :class="!call.micOn && 'bg-red-500/20 text-red-400'"
        :aria-label="call.micOn ? 'Desligar microfone' : 'Ligar microfone'"
        :aria-pressed="call.micOn"
        :title="call.micOn ? 'Desligar microfone' : 'Ligar microfone'"
        @click="call.toggleMic()"
      >
        <MicOff v-if="!call.micOn" class="h-5 w-5" />
        <Mic v-else class="h-5 w-5" />
      </button>
      <button
        type="button"
        class="focus-brand flex h-12 w-12 items-center justify-center rounded-full bg-white/10 transition hover:bg-white/20"
        :class="!call.camOn && 'bg-red-500/20 text-red-400'"
        :aria-label="call.camOn ? 'Desligar câmera' : 'Ligar câmera'"
        :aria-pressed="call.camOn"
        :title="call.camOn ? 'Desligar câmera' : 'Ligar câmera'"
        @click="call.toggleCam()"
      >
        <VideoOff v-if="!call.camOn" class="h-5 w-5" />
        <Video v-else class="h-5 w-5" />
      </button>
      <button
        v-if="canShareScreen"
        type="button"
        class="focus-brand flex h-12 w-12 items-center justify-center rounded-full bg-white/10 transition hover:bg-white/20"
        :class="call.sharing && 'bg-emerald-500/20 text-emerald-400'"
        :aria-label="call.sharing ? 'Parar compartilhamento de tela' : 'Compartilhar tela'"
        :aria-pressed="call.sharing"
        :title="call.sharing ? 'Parar compartilhamento' : 'Compartilhar tela'"
        @click="call.sharing ? call.stopScreenShare() : call.startScreenShare()"
      >
        <MonitorOff v-if="call.sharing" class="h-5 w-5" />
        <MonitorUp v-else class="h-5 w-5" />
      </button>
      <button
        type="button"
        class="focus-brand flex h-12 w-12 items-center justify-center rounded-full bg-red-500 text-white transition hover:bg-red-600"
        aria-label="Encerrar chamada"
        title="Encerrar chamada"
        @click="handleEnd"
      >
        <PhoneOff class="h-5 w-5" />
      </button>
    </footer>
  </div>
</template>
