<script setup lang="ts">
import { computed, ref } from 'vue'
import {
  Eye,
  EyeOff,
  Maximize2,
  Mic,
  MicOff,
  MonitorUp,
  PhoneOff,
  Video,
  VideoOff,
} from '@lucide/vue'
import Avatar from '@/shared/components/ui/Avatar.vue'
import StreamVideo from '@/features/calls/components/StreamVideo.vue'
import { useCallStore } from '@/features/calls/state/useCallStore'

const props = defineProps<{
  channelName?: string
  primaryStream?: MediaStream | null
  cameraStream?: MediaStream | null
  presenterName: string
  presenterColor: string
  isScreenShare: boolean
  isSelf: boolean
}>()

const emit = defineEmits<{
  (e: 'return-to-call'): void
  (e: 'end-call'): void
}>()

const call = useCallStore()
const showFaceCam = ref(true)

const hasCameraOverlay = computed(() => {
  if (!props.isScreenShare || !props.cameraStream) return false
  if (props.isSelf) return call.hasLocalCamera
  return props.cameraStream.getVideoTracks().length > 0
})

const hasMainVideo = computed(() => {
  if (!props.primaryStream) return false
  if (props.isScreenShare) return props.primaryStream.getVideoTracks().length > 0
  if (props.isSelf) return call.hasLocalCamera
  return props.primaryStream.getVideoTracks().length > 0
})
</script>

<template>
  <div class="flex h-full w-full flex-col overflow-hidden bg-neutral-950 text-white select-none">
    <header
      class="flex h-9 shrink-0 items-center justify-between gap-2 border-b border-white/10 bg-neutral-900/80 px-3"
    >
      <div class="flex min-w-0 items-center gap-2">
        <span
          class="h-2 w-2 shrink-0 rounded-full"
          :class="isScreenShare ? 'bg-emerald-400' : 'bg-emerald-500/80'"
        />
        <MonitorUp v-if="isScreenShare" class="h-3.5 w-3.5 shrink-0 text-emerald-400" />
        <span class="truncate text-xs font-semibold">
          <template v-if="isScreenShare">
            <span :style="{ color: presenterColor }">{{ presenterName }}</span>
            <span class="text-neutral-400"> · Ao vivo</span>
          </template>
          <template v-else> #{{ channelName || 'chamada' }} </template>
        </span>
      </div>
      <div class="flex shrink-0 items-center gap-1">
        <button
          v-if="hasCameraOverlay"
          type="button"
          class="flex h-7 w-7 items-center justify-center rounded-md text-neutral-300 transition hover:bg-white/10 hover:text-white"
          :title="showFaceCam ? 'Ocultar câmera' : 'Mostrar câmera'"
          :aria-label="showFaceCam ? 'Ocultar câmera' : 'Mostrar câmera'"
          @click="showFaceCam = !showFaceCam"
        >
          <EyeOff v-if="showFaceCam" class="h-3.5 w-3.5" />
          <Eye v-else class="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          class="inline-flex h-7 items-center gap-1 rounded-md px-2 text-[11px] font-medium text-neutral-200 transition hover:bg-white/10 hover:text-white"
          title="Voltar para a chamada"
          aria-label="Voltar para a chamada"
          @click="emit('return-to-call')"
        >
          <Maximize2 class="h-3.5 w-3.5" />
          <span>Voltar</span>
        </button>
      </div>
    </header>

    <div class="relative flex min-h-0 flex-1 items-center justify-center bg-black">
      <StreamVideo
        v-if="primaryStream"
        :stream="primaryStream"
        muted
        class="h-full w-full"
        :class="[
          isScreenShare ? 'object-contain' : 'object-cover',
          !isScreenShare && isSelf && '-scale-x-100',
          !hasMainVideo && 'opacity-0',
        ]"
      />
      <div
        v-if="!hasMainVideo"
        class="absolute inset-0 flex flex-col items-center justify-center gap-2"
      >
        <Avatar :fallback="presenterName.slice(0, 2).toUpperCase()" class="h-14 w-14 text-base" />
        <span class="text-xs font-semibold" :style="{ color: presenterColor }">
          {{ presenterName }}
        </span>
      </div>

      <div
        v-if="hasCameraOverlay && showFaceCam"
        class="absolute right-2.5 bottom-2.5 w-28 overflow-hidden rounded-lg bg-neutral-900 shadow-2xl ring-1 ring-white/25"
      >
        <StreamVideo
          :stream="cameraStream"
          muted
          class="aspect-video w-full object-cover"
          :class="isSelf && '-scale-x-100'"
        />
        <div
          class="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent px-1.5 py-0.5 text-[10px] font-semibold"
        >
          <span class="block truncate" :style="{ color: presenterColor }">
            {{ presenterName }}
          </span>
        </div>
      </div>
    </div>

    <footer
      class="flex h-12 shrink-0 items-center justify-center gap-2.5 border-t border-white/10 bg-neutral-900/80 px-3"
    >
      <button
        type="button"
        class="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 transition hover:bg-white/20"
        :class="!call.micOn && 'bg-red-500/20 text-red-400'"
        :title="call.micOn ? 'Desligar microfone' : 'Ligar microfone'"
        :aria-label="call.micOn ? 'Desligar microfone' : 'Ligar microfone'"
        @click="call.toggleMic()"
      >
        <MicOff v-if="!call.micOn" class="h-4 w-4" />
        <Mic v-else class="h-4 w-4" />
      </button>
      <button
        type="button"
        class="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 transition hover:bg-white/20"
        :class="!call.camOn && 'bg-red-500/20 text-red-400'"
        :title="call.camOn ? 'Desligar câmera' : 'Ligar câmera'"
        :aria-label="call.camOn ? 'Desligar câmera' : 'Ligar câmera'"
        @click="call.toggleCam()"
      >
        <VideoOff v-if="!call.camOn" class="h-4 w-4" />
        <Video v-else class="h-4 w-4" />
      </button>
      <button
        type="button"
        class="flex h-8 w-8 items-center justify-center rounded-full bg-red-500 text-white transition hover:bg-red-600"
        title="Encerrar chamada"
        aria-label="Encerrar chamada"
        @click="emit('end-call')"
      >
        <PhoneOff class="h-4 w-4" />
      </button>
    </footer>
  </div>
</template>
