<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import {
  Eye,
  EyeOff,
  Maximize2,
  Mic,
  MicOff,
  MonitorOff,
  MonitorUp,
  PhoneOff,
  Video,
  VideoOff,
} from '@lucide/vue'
import Avatar from '@/shared/components/ui/Avatar.vue'
import StreamVideo from '@/features/calls/components/StreamVideo.vue'
import { useCallStore } from '@/features/calls/state/useCallStore'

const props = withDefaults(
  defineProps<{
    channelName?: string
    primaryStream?: MediaStream | null
    cameraStream?: MediaStream | null
    presenterName: string
    presenterColor: string
    presenterAvatar?: string | null
    isScreenShare: boolean
    isSelf: boolean
    isSelfPresenting?: boolean
    hideControls?: boolean
  }>(),
  { presenterAvatar: null, isSelfPresenting: false, hideControls: false },
)

const emit = defineEmits<{
  (e: 'return-to-call'): void
  (e: 'end-call'): void
  (e: 'stop-share'): void
}>()

const call = useCallStore()
const showFaceCam = ref(false)
const trackTick = ref(0)

function hasLiveVideoTrack(stream?: MediaStream | null): boolean {
  if (!stream) return false
  return stream
    .getVideoTracks()
    .some((track) => track.readyState === 'live' && track.enabled && !track.muted)
}

let cleanupTrackListeners: (() => void) | null = null

watch(
  () => props.primaryStream,
  (stream) => {
    cleanupTrackListeners?.()
    cleanupTrackListeners = null
    if (!stream) return
    const bump = () => {
      trackTick.value += 1
    }
    const tracks = stream.getVideoTracks()
    for (const track of tracks) {
      track.addEventListener('mute', bump)
      track.addEventListener('unmute', bump)
      track.addEventListener('ended', bump)
    }
    cleanupTrackListeners = () => {
      for (const track of tracks) {
        track.removeEventListener('mute', bump)
        track.removeEventListener('unmute', bump)
        track.removeEventListener('ended', bump)
      }
    }
  },
  { immediate: true },
)

onBeforeUnmount(() => {
  cleanupTrackListeners?.()
  cleanupTrackListeners = null
})

const isSelfPresentingAlone = computed(() => props.isSelfPresenting && props.isSelf)

const hasCameraOverlay = computed(() => {
  if (!props.isScreenShare || !props.cameraStream || props.isSelf) return false
  return props.cameraStream.getVideoTracks().length > 0
})

const hasMainVideo = computed(() => {
  void trackTick.value
  if (isSelfPresentingAlone.value || !props.primaryStream) return false
  if (props.isScreenShare) return hasLiveVideoTrack(props.primaryStream)
  if (props.isSelf) return call.hasLocalCamera && hasLiveVideoTrack(props.primaryStream)
  return hasLiveVideoTrack(props.primaryStream)
})
</script>

<template>
  <div
    class="pip-shell @container relative h-full w-full overflow-hidden bg-neutral-950 text-white select-none"
    :class="hasMainVideo && !isSelfPresentingAlone && 'pip-auto-hide'"
  >
    <div
      v-if="isSelfPresentingAlone"
      class="flex h-full w-full flex-col items-center justify-center gap-3 px-4 pb-12 text-center"
    >
      <div
        class="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-400 ring-1 ring-emerald-400/30"
      >
        <MonitorUp class="h-6 w-6" />
      </div>
      <div class="space-y-1">
        <p class="text-sm font-semibold text-white">Você está apresentando</p>
        <p class="text-xs text-neutral-400">Aguardando outros participantes</p>
      </div>
      <button
        type="button"
        class="pip-btn inline-flex h-8 items-center gap-1.5 rounded-full bg-white/10 px-3 text-xs font-medium text-white hover:bg-white/20"
        @click="emit('stop-share')"
      >
        <MonitorOff class="h-3.5 w-3.5" />
        <span>Parar</span>
      </button>
    </div>

    <div v-else class="relative flex h-full w-full items-center justify-center bg-black">
      <StreamVideo
        v-if="hasMainVideo && primaryStream"
        :stream="primaryStream"
        muted
        class="h-full w-full"
        :class="[
          isScreenShare ? 'object-contain' : 'object-cover',
          !isScreenShare && isSelf && '-scale-x-100',
        ]"
      />
      <div
        v-if="!hasMainVideo"
        class="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-neutral-900 px-3"
        :class="!hideControls && 'pb-10'"
      >
        <Avatar
          :src="presenterAvatar ?? undefined"
          :fallback="presenterName.slice(0, 2).toUpperCase()"
          class="h-14 w-14 text-base"
        />
        <span
          class="max-w-full truncate text-xs font-semibold"
          :style="{ color: presenterColor }"
        >
          {{ presenterName }}
        </span>
        <span class="max-w-full truncate text-[11px] text-neutral-400">
          {{
            isSelf
              ? call.micOn
                ? 'Em chamada'
                : 'Microfone desativado'
              : `#${channelName || 'chamada'}`
          }}
        </span>
      </div>

      <div
        v-if="hasCameraOverlay && showFaceCam"
        class="absolute right-2.5 bottom-14 z-10 w-20 overflow-hidden rounded-lg bg-neutral-900 shadow-2xl ring-1 ring-white/25 @[340px]:w-28"
      >
        <StreamVideo :stream="cameraStream" muted class="aspect-video w-full object-cover" />
      </div>
    </div>

    <header
      v-if="!hideControls"
      class="pip-chrome pip-chrome-top pointer-events-none absolute inset-x-0 top-0 z-20 flex items-center justify-between gap-2 bg-gradient-to-b from-black/75 via-black/35 to-transparent px-2.5 py-2"
    >
      <div class="flex min-w-0 items-center gap-1.5">
        <template v-if="isSelfPresenting">
          <span
            class="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-500/20 px-2 py-0.5 text-[11px] font-semibold text-emerald-300 ring-1 ring-emerald-400/30"
          >
            <MonitorUp class="h-3 w-3" />
            <span class="hidden @[260px]:inline">Apresentando</span>
          </span>
          <span
            v-if="!isSelf"
            class="truncate text-xs font-semibold drop-shadow"
            :style="{ color: presenterColor }"
          >
            {{ presenterName }}
          </span>
        </template>
        <template v-else-if="isScreenShare">
          <MonitorUp class="h-3.5 w-3.5 shrink-0 text-emerald-400" />
          <span
            class="truncate text-xs font-semibold drop-shadow"
            :style="{ color: presenterColor }"
          >
            {{ presenterName }}
          </span>
        </template>
        <template v-else>
          <span class="truncate text-xs font-semibold text-white/95 drop-shadow">
            {{ presenterName || `#${channelName || 'chamada'}` }}
          </span>
        </template>
      </div>

      <div class="pointer-events-auto flex shrink-0 items-center gap-1">
        <button
          v-if="hasCameraOverlay"
          type="button"
          class="pip-btn flex h-7 w-7 items-center justify-center rounded-full bg-black/55 text-neutral-200 backdrop-blur-sm hover:bg-black/80 hover:text-white"
          :class="showFaceCam && 'text-emerald-300'"
          :title="showFaceCam ? 'Ocultar câmera do apresentador' : 'Mostrar câmera do apresentador'"
          :aria-label="
            showFaceCam ? 'Ocultar câmera do apresentador' : 'Mostrar câmera do apresentador'
          "
          :aria-pressed="showFaceCam"
          @click="showFaceCam = !showFaceCam"
        >
          <EyeOff v-if="showFaceCam" class="h-3.5 w-3.5" />
          <Eye v-else class="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          class="pip-btn inline-flex h-7 items-center gap-1 rounded-full bg-black/55 px-2 text-[11px] font-medium text-neutral-100 backdrop-blur-sm hover:bg-black/80"
          title="Voltar para a chamada"
          aria-label="Voltar para a chamada"
          @click="emit('return-to-call')"
        >
          <Maximize2 class="h-3.5 w-3.5" />
          <span class="hidden @[340px]:inline">Voltar</span>
        </button>
      </div>
    </header>

    <footer
      v-if="!hideControls"
      class="pip-chrome pip-chrome-bottom absolute bottom-2.5 left-1/2 z-20 flex -translate-x-1/2 items-center gap-1.5 rounded-full bg-neutral-950/85 px-2 py-1.5 shadow-xl ring-1 ring-white/15 backdrop-blur-md"
    >
      <button
        type="button"
        class="pip-btn flex h-8 w-8 items-center justify-center rounded-full bg-white/10 hover:bg-white/20"
        :class="!call.micOn && 'bg-red-500/20 text-red-400 hover:bg-red-500/30'"
        :title="call.micOn ? 'Desligar microfone' : 'Ligar microfone'"
        :aria-label="call.micOn ? 'Desligar microfone' : 'Ligar microfone'"
        :aria-pressed="call.micOn"
        @click="call.toggleMic()"
      >
        <MicOff v-if="!call.micOn" class="h-4 w-4" />
        <Mic v-else class="h-4 w-4" />
      </button>
      <button
        type="button"
        class="pip-btn flex h-8 w-8 items-center justify-center rounded-full bg-white/10 hover:bg-white/20"
        :class="!call.camOn && 'bg-red-500/20 text-red-400 hover:bg-red-500/30'"
        :title="call.camOn ? 'Desligar câmera' : 'Ligar câmera'"
        :aria-label="call.camOn ? 'Desligar câmera' : 'Ligar câmera'"
        :aria-pressed="call.camOn"
        @click="call.toggleCam()"
      >
        <VideoOff v-if="!call.camOn" class="h-4 w-4" />
        <Video v-else class="h-4 w-4" />
      </button>
      <button
        v-if="isSelfPresenting"
        type="button"
        class="pip-btn flex h-8 w-8 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30"
        title="Parar compartilhamento de tela"
        aria-label="Parar compartilhamento de tela"
        @click="emit('stop-share')"
      >
        <MonitorOff class="h-4 w-4" />
      </button>
      <button
        type="button"
        class="pip-btn flex h-8 w-8 items-center justify-center rounded-full bg-red-500 text-white hover:bg-red-600"
        title="Encerrar chamada"
        aria-label="Encerrar chamada"
        @click="emit('end-call')"
      >
        <PhoneOff class="h-4 w-4" />
      </button>
    </footer>
  </div>
</template>

<style scoped>
.pip-btn {
  transition:
    transform 150ms var(--ease-out, cubic-bezier(0.23, 1, 0.32, 1)),
    background-color 150ms ease,
    color 150ms ease;
}

.pip-btn:active {
  transform: scale(0.97);
}

.pip-chrome {
  transition:
    opacity 180ms var(--ease-out, cubic-bezier(0.23, 1, 0.32, 1)),
    transform 180ms var(--ease-out, cubic-bezier(0.23, 1, 0.32, 1));
}

@media (hover: hover) and (pointer: fine) {
  .pip-auto-hide .pip-chrome {
    opacity: 0;
  }

  .pip-auto-hide .pip-chrome-top {
    transform: translateY(-4px);
  }

  .pip-auto-hide .pip-chrome-bottom {
    transform: translateY(4px);
  }

  .pip-auto-hide:hover .pip-chrome,
  .pip-auto-hide:focus-within .pip-chrome {
    opacity: 1;
    transform: translateY(0);
  }
}

@media (prefers-reduced-motion: reduce) {
  .pip-btn,
  .pip-chrome {
    transition: opacity 150ms ease;
  }

  .pip-btn:active,
  .pip-auto-hide .pip-chrome-top,
  .pip-auto-hide .pip-chrome-bottom,
  .pip-auto-hide:hover .pip-chrome,
  .pip-auto-hide:focus-within .pip-chrome {
    transform: none;
  }
}
</style>
