<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { Download, Maximize, Maximize2, Minimize, Pause, Play, RefreshCw, VideoOff, Volume2, VolumeX } from '@lucide/vue'
import { resolveMediaUrl } from '@/features/chat/services/audio-media'

const props = withDefaults(
  defineProps<{
    src: string
    width?: number | null
    height?: number | null
    lightbox?: boolean
    expandable?: boolean
  }>(),
  {
    lightbox: false,
    expandable: false,
  },
)

const emit = defineEmits<{
  (e: 'expand'): void
}>()

const containerEl = ref<HTMLElement | null>(null)
const videoEl = ref<HTMLVideoElement | null>(null)

const playing = ref(false)
const muted = ref(false)
const currentTime = ref(0)
const duration = ref(0)
const rate = ref<1 | 1.5 | 2>(1)
const controlsVisible = ref(true)
const isFullscreen = ref(false)
const retryCount = ref(0)
const hasError = ref(false)

const resolvedSrc = computed(() => {
  const base = resolveMediaUrl(props.src)
  if (!base) return ''
  if (retryCount.value <= 0) return base
  return `${base}${base.includes('?') ? '&' : '?'}retry=${retryCount.value}`
})

let hideTimer: ReturnType<typeof setTimeout> | null = null

const progressPercent = computed(() => {
  if (!duration.value || !Number.isFinite(duration.value)) return 0
  return Math.min(100, Math.max(0, (currentTime.value / duration.value) * 100))
})

function formatTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '0:00'
  const total = Math.floor(sec)
  const mins = Math.floor(total / 60)
  const secs = total % 60
  return `${mins}:${secs.toString().padStart(2, '0')}`
}

function clearHideTimer() {
  if (hideTimer) {
    clearTimeout(hideTimer)
    hideTimer = null
  }
}

function scheduleHide() {
  clearHideTimer()
  if (!playing.value) {
    controlsVisible.value = true
    return
  }
  hideTimer = setTimeout(() => {
    if (playing.value) controlsVisible.value = false
  }, 2000)
}

function revealControls() {
  controlsVisible.value = true
  scheduleHide()
}

function togglePlay() {
  const video = videoEl.value
  if (!video) return
  if (video.paused || video.ended) {
    void video.play()
  } else {
    video.pause()
  }
}

function toggleMute() {
  const video = videoEl.value
  if (!video) return
  video.muted = !video.muted
  muted.value = video.muted
  revealControls()
}

function cycleRate() {
  const next: 1 | 1.5 | 2 = rate.value === 1 ? 1.5 : rate.value === 1.5 ? 2 : 1
  rate.value = next
  if (videoEl.value) {
    videoEl.value.playbackRate = next
  }
  revealControls()
}

function onSeek(event: Event) {
  const input = event.target as HTMLInputElement
  const video = videoEl.value
  if (!video || !duration.value) return
  const nextTime = (Number(input.value) / 100) * duration.value
  video.currentTime = nextTime
  currentTime.value = nextTime
  revealControls()
}

async function toggleFullscreen() {
  const target = containerEl.value
  if (!target) return
  if (document.fullscreenElement) {
    await document.exitFullscreen()
    isFullscreen.value = false
  } else {
    await target.requestFullscreen()
    isFullscreen.value = true
  }
  revealControls()
}

function onLoadedMetadata() {
  hasError.value = false
  if (!videoEl.value) return
  duration.value = videoEl.value.duration || 0
}

function onError() {
  hasError.value = true
  playing.value = false
  clearHideTimer()
}

function retryLoad() {
  hasError.value = false
  retryCount.value += 1
  void nextTick(() => {
    videoEl.value?.load()
  })
}

watch(
  () => props.src,
  () => {
    hasError.value = false
    retryCount.value = 0
  },
)

function onTimeUpdate() {
  if (!videoEl.value) return
  currentTime.value = videoEl.value.currentTime
}

function onPlay() {
  playing.value = true
  scheduleHide()
}

function onPause() {
  playing.value = false
  clearHideTimer()
  controlsVisible.value = true
}

function onEnded() {
  playing.value = false
  clearHideTimer()
  controlsVisible.value = true
}

function onFullscreenChange() {
  isFullscreen.value = Boolean(document.fullscreenElement)
}

if (typeof document !== 'undefined') {
  document.addEventListener('fullscreenchange', onFullscreenChange)
}

onBeforeUnmount(() => {
  clearHideTimer()
  if (typeof document !== 'undefined') {
    document.removeEventListener('fullscreenchange', onFullscreenChange)
  }
})
</script>

<template>
  <div
    ref="containerEl"
    class="video-player group/video border-border relative overflow-hidden rounded-xl border bg-black select-none"
    :class="lightbox ? 'w-[min(85vw,960px)] max-w-full' : 'w-full max-w-md'"
    @mousemove="revealControls"
    @mouseleave="playing && (controlsVisible = false)"
  >
    <div
      v-if="hasError"
      class="bg-muted/40 flex min-h-44 flex-col items-center justify-center gap-2 px-4 py-6 text-center"
    >
      <div class="bg-muted text-muted-foreground flex h-10 w-10 items-center justify-center rounded-full">
        <VideoOff class="h-5 w-5" />
      </div>
      <div class="space-y-0.5">
        <p class="text-foreground text-xs font-semibold">Vídeo indisponível</p>
        <p class="text-muted-foreground text-[11px]">Não foi possível carregar este vídeo.</p>
      </div>
      <button
        type="button"
        class="focus-brand border-border bg-card text-foreground hover:bg-accent mt-1 inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors"
        @click="retryLoad"
      >
        <RefreshCw class="h-3.5 w-3.5" />
        Tentar novamente
      </button>
    </div>

    <template v-else>
      <video
        ref="videoEl"
        :src="resolvedSrc"
        preload="metadata"
        playsinline
        class="block w-full cursor-pointer object-contain bg-black"
        :class="[
          lightbox ? 'max-h-[76vh]' : 'max-h-80',
          isFullscreen && '!max-h-screen h-full',
        ]"
        @click="togglePlay"
        @loadedmetadata="onLoadedMetadata"
        @timeupdate="onTimeUpdate"
        @play="onPlay"
        @pause="onPause"
        @ended="onEnded"
        @error="onError"
      />

      <button
        v-if="expandable"
        type="button"
        class="focus-brand absolute top-2 right-2 z-10 flex h-8 w-8 items-center justify-center rounded-md bg-black/60 text-white/90 opacity-0 backdrop-blur-sm transition-opacity duration-150 group-hover/video:opacity-100 focus-visible:opacity-100 hover:bg-black/80 hover:text-white"
        aria-label="Abrir no visualizador"
        title="Abrir no visualizador"
        @click.stop="emit('expand')"
      >
        <Maximize2 class="h-4 w-4" />
      </button>

      <button
        type="button"
        class="center-play focus-brand absolute inset-0 m-auto flex h-12 w-12 items-center justify-center rounded-full bg-black/65 text-white shadow-lg backdrop-blur-sm"
        :class="playing ? 'pointer-events-none scale-95 opacity-0' : 'scale-100 opacity-100'"
        aria-label="Reproduzir vídeo"
        @click.stop="togglePlay"
      >
        <Play class="ml-0.5 h-5 w-5 fill-current" />
      </button>

      <div
        class="control-bar absolute inset-x-0 bottom-0 flex flex-col gap-1.5 bg-gradient-to-t from-black/85 via-black/55 to-transparent px-3 pt-6 pb-2.5 text-white"
        :class="controlsVisible || !playing ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-1 opacity-0'"
        @click.stop
      >
        <div class="relative flex h-3 items-center">
          <div class="h-1 w-full overflow-hidden rounded-full bg-white/25">
            <div
              class="bg-brand h-full rounded-full"
              :style="{ width: `${progressPercent}%` }"
            />
          </div>
          <input
            type="range"
            min="0"
            max="100"
            step="0.2"
            :value="progressPercent"
            aria-label="Progresso do vídeo"
            class="absolute inset-0 h-full w-full cursor-pointer opacity-0"
            @input="onSeek"
          />
        </div>

        <div class="flex items-center justify-between gap-2 text-xs">
          <div class="flex items-center gap-1.5">
            <button
              type="button"
              class="focus-brand flex h-7 w-7 items-center justify-center rounded-md text-white/90 transition-colors hover:bg-white/15 hover:text-white"
              :aria-label="playing ? 'Pausar vídeo' : 'Reproduzir vídeo'"
              @click="togglePlay"
            >
              <Pause v-if="playing" class="h-3.5 w-3.5 fill-current" />
              <Play v-else class="ml-0.5 h-3.5 w-3.5 fill-current" />
            </button>

            <button
              type="button"
              class="focus-brand flex h-7 w-7 items-center justify-center rounded-md text-white/90 transition-colors hover:bg-white/15 hover:text-white"
              :aria-label="muted ? 'Ativar som' : 'Silenciar'"
              @click="toggleMute"
            >
              <VolumeX v-if="muted" class="h-3.5 w-3.5" />
              <Volume2 v-else class="h-3.5 w-3.5" />
            </button>

            <span class="ml-0.5 text-[11px] font-medium text-white/85 tabular-nums">
              {{ formatTime(currentTime) }} / {{ formatTime(duration) }}
            </span>
          </div>

          <div class="flex items-center gap-1">
            <button
              type="button"
              class="focus-brand rounded-md px-1.5 py-0.5 text-[11px] font-semibold text-white/90 tabular-nums transition-colors hover:bg-white/15 hover:text-white"
              aria-label="Velocidade de reprodução"
              @click="cycleRate"
            >
              {{ rate }}x
            </button>

            <a
              :href="resolveMediaUrl(src)"
              download
              class="focus-brand flex h-7 w-7 items-center justify-center rounded-md text-white/90 transition-colors hover:bg-white/15 hover:text-white"
              aria-label="Baixar vídeo"
              title="Baixar vídeo"
            >
              <Download class="h-3.5 w-3.5" />
            </a>

            <button
              type="button"
              class="focus-brand flex h-7 w-7 items-center justify-center rounded-md text-white/90 transition-colors hover:bg-white/15 hover:text-white"
              :aria-label="isFullscreen ? 'Sair da tela cheia' : 'Tela cheia'"
              @click="toggleFullscreen"
            >
              <Minimize v-if="isFullscreen" class="h-3.5 w-3.5" />
              <Maximize v-else class="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </template>
  </div>
</template>

<style scoped>
.center-play {
  transition:
    opacity 180ms cubic-bezier(0.23, 1, 0.32, 1),
    transform 180ms cubic-bezier(0.23, 1, 0.32, 1);
}

.center-play:active {
  transform: scale(0.95);
}

.control-bar {
  transition:
    opacity 180ms cubic-bezier(0.23, 1, 0.32, 1),
    transform 180ms cubic-bezier(0.23, 1, 0.32, 1);
}

@media (hover: hover) and (pointer: fine) {
  .video-player:hover .center-play:not(.opacity-0) {
    transform: scale(1.06);
  }
}

@media (prefers-reduced-motion: reduce) {
  .center-play,
  .control-bar {
    transition: none;
  }
}
</style>
