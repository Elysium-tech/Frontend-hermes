<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import {
  Loader2,
  Mic,
  MicOff,
  MonitorOff,
  MonitorUp,
  PhoneOff,
  Video,
  VideoOff,
} from '@lucide/vue'
import Avatar from '@/shared/components/ui/Avatar.vue'
import Button from '@/shared/components/ui/Button.vue'
import RemotePeerTile from '@/features/calls/components/RemotePeerTile.vue'
import { useCallStore } from '@/features/calls/state/useCallStore'
import { useAuthStore } from '@/features/auth/state/useAuthStore'

const props = defineProps<{ guildId: string; channelId: string; channelName?: string }>()
const emit = defineEmits<{ (e: 'ended'): void }>()

const call = useCallStore()
const auth = useAuthStore()
const localVideo = ref<HTMLVideoElement | null>(null)

const displayName = computed(() => auth.displayName || 'Você')
const remoteParticipants = computed(() => call.remoteParticipants)
const canShareScreen = computed(() => Boolean(navigator.mediaDevices?.getDisplayMedia))
const participantCount = computed(() => call.participants.length)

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
  call.reset()
  emit('ended')
}

onBeforeUnmount(() => {
  if (call.phase === 'active' || call.phase === 'connecting') call.end()
  call.reset()
})
</script>

<template>
  <div class="fixed inset-0 z-50 flex flex-col bg-neutral-950 text-white">
    <header class="flex items-center justify-between border-b border-white/10 px-6 py-4">
      <div>
        <p class="text-[11px] font-bold tracking-wide text-neutral-400 uppercase">
          Chamada de voz e vídeo
        </p>
        <h1 class="text-lg font-bold">{{ channelName ? `#${channelName}` : 'Chamada' }}</h1>
      </div>
      <span class="rounded-full bg-white/10 px-3 py-1 text-xs capitalize">
        {{ call.phase }} · {{ participantCount }}
        {{ participantCount === 1 ? 'participante' : 'participantes' }}
      </span>
    </header>

    <main class="flex flex-1 flex-col items-center justify-center gap-4 overflow-y-auto px-6 py-6">
      <template v-if="call.phase === 'idle'">
        <p class="max-w-md text-center text-sm text-neutral-400">
          Entre na chamada para conversar com áudio, vídeo e compartilhamento de tela.
        </p>
        <Button size="lg" @click="handleStart">Entrar na chamada</Button>
        <p v-if="call.mediaError" class="max-w-md text-center text-sm text-amber-400">
          {{ call.mediaError }}
        </p>
      </template>

      <template v-else-if="call.phase === 'connecting'">
        <Loader2 class="h-8 w-8 animate-spin" />
        <p class="text-sm text-neutral-400">Preparando dispositivos e conectando...</p>
        <Button variant="outline" size="sm" @click="handleEnd">Cancelar</Button>
        <p v-if="call.mediaError" class="max-w-md text-center text-sm text-amber-400">
          {{ call.mediaError }}
        </p>
      </template>

      <template v-else-if="call.phase === 'active'">
        <div class="grid w-full max-w-5xl gap-4 sm:grid-cols-2">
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
              class="absolute bottom-2 left-2 flex items-center gap-2 rounded bg-black/60 px-2 py-1 text-xs"
            >
              <MicOff v-if="!call.micOn" class="h-3.5 w-3.5 text-red-400" />
              <Mic v-else class="h-3.5 w-3.5" />
              {{ displayName }} <span class="text-neutral-400">(você)</span>
              <span v-if="call.sharing" class="text-emerald-400">· compartilhando</span>
            </div>
          </div>

          <RemotePeerTile
            v-for="id in remoteParticipants"
            :key="id"
            :user-id="id"
            :stream="call.remoteStreams[id]"
          />
        </div>

        <p v-if="call.mediaError" class="text-center text-sm text-amber-400">
          {{ call.mediaError }}
        </p>
        <p v-if="call.error" class="text-center text-sm text-amber-400">{{ call.error }}</p>
      </template>

      <template v-else-if="call.phase === 'ended'">
        <PhoneOff class="h-8 w-8 text-neutral-400" />
        <p class="text-sm text-neutral-400">Chamada encerrada.</p>
        <p v-if="call.error" class="max-w-md text-center text-sm text-amber-400">
          {{ call.error }}
        </p>
        <div class="flex flex-wrap items-center justify-center gap-2">
          <Button variant="outline" @click="handleStart">Tentar novamente</Button>
          <Button variant="outline" @click="handleClose">Voltar ao canal</Button>
        </div>
      </template>
    </main>

    <footer
      v-if="call.phase === 'active'"
      class="flex items-center justify-center gap-3 border-t border-white/10 px-6 py-5"
    >
      <button
        type="button"
        aria-label="Alternar microfone"
        class="flex h-11 w-11 items-center justify-center rounded-full bg-white/10 transition hover:bg-white/20"
        :class="!call.micOn && 'bg-red-500/20 text-red-400'"
        @click="call.toggleMic()"
      >
        <MicOff v-if="!call.micOn" class="h-5 w-5" />
        <Mic v-else class="h-5 w-5" />
      </button>
      <button
        type="button"
        aria-label="Alternar câmera"
        class="flex h-11 w-11 items-center justify-center rounded-full bg-white/10 transition hover:bg-white/20"
        :class="!call.camOn && 'bg-red-500/20 text-red-400'"
        @click="call.toggleCam()"
      >
        <VideoOff v-if="!call.camOn" class="h-5 w-5" />
        <Video v-else class="h-5 w-5" />
      </button>
      <button
        v-if="canShareScreen"
        type="button"
        aria-label="Compartilhar tela"
        class="flex h-11 w-11 items-center justify-center rounded-full bg-white/10 transition hover:bg-white/20"
        :class="call.sharing && 'bg-emerald-500/20 text-emerald-400'"
        @click="call.sharing ? call.stopScreenShare() : call.startScreenShare()"
      >
        <MonitorOff v-if="call.sharing" class="h-5 w-5" />
        <MonitorUp v-else class="h-5 w-5" />
      </button>
      <button
        type="button"
        aria-label="Encerrar chamada"
        class="flex h-11 w-11 items-center justify-center rounded-full bg-red-500 text-white transition hover:bg-red-600"
        @click="handleEnd"
      >
        <PhoneOff class="h-5 w-5" />
      </button>
    </footer>
  </div>
</template>
