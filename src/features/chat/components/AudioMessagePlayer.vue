<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { Pause, Play, Volume2 } from '@lucide/vue'
import Select from '@/shared/components/ui/Select.vue'
import { vTooltip } from '@/shared/components/ui/tooltip'
import { formatAudioTime, resolveMediaUrl } from '@/features/chat/services/audio-media'
import { fallbackWaveform, loadAudioWaveform } from '@/features/chat/services/audio-waveform'
import { AUDIO_PLAYBACK_RATES, type AudioPlaybackRate } from '@/shared/types/audio'

const BAR_COUNT = 52
const rateOptions = AUDIO_PLAYBACK_RATES.map((rate) => ({
  value: String(rate),
  label: `${rate}x`,
}))

const props = withDefaults(
  defineProps<{
    src: string
    durationMs?: number | null
    dark?: boolean
  }>(),
  { dark: false, durationMs: 0 },
)

const audioEl = ref<HTMLAudioElement | null>(null)
const waveformEl = ref<HTMLElement | null>(null)
const playing = ref(false)
const failed = ref(false)
const dragging = ref(false)
const currentTime = ref(0)
const metadataDuration = ref(0)
const playbackRate = ref<AudioPlaybackRate>(1)
const waveform = ref<number[]>(fallbackWaveform(props.src, BAR_COUNT))

let rafId = 0
let waveformToken = 0

const resolvedSrc = computed(() => resolveMediaUrl(props.src))
const duration = computed(() => {
  if (Number.isFinite(metadataDuration.value) && metadataDuration.value > 0) {
    return metadataDuration.value
  }
  return Math.max(0, (props.durationMs ?? 0) / 1000)
})
const playedBars = computed(() => {
  if (duration.value <= 0) return 0
  const ratio = Math.min(1, Math.max(0, currentTime.value / duration.value))
  return ratio <= 0 ? 0 : Math.ceil(ratio * waveform.value.length)
})

function applyRate() {
  if (audioEl.value) audioEl.value.playbackRate = playbackRate.value
}

function stopProgressLoop() {
  if (rafId) {
    cancelAnimationFrame(rafId)
    rafId = 0
  }
}

function progressLoop() {
  const element = audioEl.value
  if (!element || element.paused) {
    stopProgressLoop()
    return
  }
  if (!dragging.value) currentTime.value = element.currentTime
  rafId = requestAnimationFrame(progressLoop)
}

function startProgressLoop() {
  stopProgressLoop()
  rafId = requestAnimationFrame(progressLoop)
}

async function toggle() {
  const element = audioEl.value
  if (!element || failed.value) return
  if (element.paused) {
    try {
      await element.play()
    } catch {
      failed.value = true
    }
  } else {
    element.pause()
  }
}

function onLoadedMetadata() {
  const element = audioEl.value
  if (!element) return
  if (Number.isFinite(element.duration) && element.duration > 0) {
    metadataDuration.value = element.duration
  }
  applyRate()
}

function onTimeUpdate() {
  if (!dragging.value) currentTime.value = audioEl.value?.currentTime ?? 0
}

function seekToTime(time: number) {
  if (failed.value || duration.value <= 0) return
  const next = Math.min(duration.value, Math.max(0, time))
  const element = audioEl.value
  if (element) element.currentTime = next
  currentTime.value = next
}

function seekFromClientX(clientX: number) {
  const element = waveformEl.value
  if (!element || duration.value <= 0) return
  const rect = element.getBoundingClientRect()
  if (rect.width <= 0) return
  const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width))
  seekToTime(ratio * duration.value)
}

function onWaveformPointerDown(event: PointerEvent) {
  if (failed.value || duration.value <= 0) return
  event.preventDefault()
  dragging.value = true
  const target = event.currentTarget as HTMLElement
  try {
    target.setPointerCapture(event.pointerId)
  } catch {
  }
  seekFromClientX(event.clientX)
}

function onWaveformPointerMove(event: PointerEvent) {
  if (!dragging.value) return
  seekFromClientX(event.clientX)
}

function onWaveformPointerUp(event: PointerEvent) {
  if (!dragging.value) return
  dragging.value = false
  const target = event.currentTarget as HTMLElement
  try {
    if (target.hasPointerCapture(event.pointerId)) target.releasePointerCapture(event.pointerId)
  } catch {
  }
}

function onWaveformKeydown(event: KeyboardEvent) {
  if (failed.value || duration.value <= 0) return
  const step = event.shiftKey ? 1 : 5
  switch (event.key) {
    case 'ArrowRight':
      event.preventDefault()
      seekToTime(currentTime.value + step)
      break
    case 'ArrowLeft':
      event.preventDefault()
      seekToTime(currentTime.value - step)
      break
    case 'Home':
      event.preventDefault()
      seekToTime(0)
      break
    case 'End':
      event.preventDefault()
      seekToTime(duration.value)
      break
    default:
      break
  }
}

function onEnded() {
  playing.value = false
  stopProgressLoop()
  currentTime.value = 0
  const element = audioEl.value
  if (element) element.currentTime = 0
}

function onPlay() {
  playing.value = true
  startProgressLoop()
}

function onPause() {
  playing.value = false
  stopProgressLoop()
  if (audioEl.value && !dragging.value) currentTime.value = audioEl.value.currentTime
}

function onError() {
  failed.value = true
  playing.value = false
  stopProgressLoop()
}

function onRateChange(value: string) {
  const rate = AUDIO_PLAYBACK_RATES.find((candidate) => candidate === Number(value)) ?? 1
  playbackRate.value = rate
  applyRate()
}

async function refreshWaveform() {
  const token = ++waveformToken
  waveform.value = fallbackWaveform(props.src, BAR_COUNT)
  const peaks = await loadAudioWaveform(resolvedSrc.value, BAR_COUNT)
  if (token === waveformToken) waveform.value = peaks
}

watch(resolvedSrc, () => {
  failed.value = false
  playing.value = false
  currentTime.value = 0
  metadataDuration.value = 0
  stopProgressLoop()
  void refreshWaveform()
}, { immediate: true })

onBeforeUnmount(() => {
  waveformToken += 1
  stopProgressLoop()
  audioEl.value?.pause()
})
</script>

<template>
  <div
    class="flex max-w-md items-center gap-2 rounded-xl border px-2 py-1.5"
    :class="dark ? 'border-white/10 bg-white/5' : 'border-border bg-muted/50'"
  >
    <button
      v-tooltip="failed ? 'Áudio indisponível' : playing ? 'Pausar áudio' : 'Reproduzir áudio'"
      type="button"
      class="focus-brand flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition disabled:opacity-50"
      :class="
        dark
          ? 'bg-emerald-400 text-neutral-950 hover:bg-emerald-300'
          : 'bg-primary text-primary-foreground hover:bg-primary/90'
      "
      :aria-label="failed ? 'Áudio indisponível' : playing ? 'Pausar áudio' : 'Reproduzir áudio'"
      :disabled="failed"
      @click="toggle"
    >
      <Volume2 v-if="failed" class="h-4 w-4" />
      <Pause v-else-if="playing" class="h-4 w-4" />
      <Play v-else class="h-4 w-4" />
    </button>

    <div class="min-w-0 flex-1">
      <div
        ref="waveformEl"
        role="slider"
        tabindex="0"
        :aria-valuemin="0"
        :aria-valuemax="duration"
        :aria-valuenow="currentTime"
        :aria-valuetext="`${formatAudioTime(currentTime)} de ${formatAudioTime(duration)}`"
        :aria-label="`Posição do áudio (${formatAudioTime(currentTime)} de ${formatAudioTime(duration)})`"
        :aria-disabled="failed || duration <= 0"
        class="focus-brand flex h-8 touch-none items-center gap-[1.5px] rounded-sm select-none"
        :class="failed || duration <= 0 ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'"
        @pointerdown="onWaveformPointerDown"
        @pointermove="onWaveformPointerMove"
        @pointerup="onWaveformPointerUp"
        @pointercancel="onWaveformPointerUp"
        @keydown="onWaveformKeydown"
      >
        <span
          v-for="(peak, index) in waveform"
          :key="index"
          class="min-w-[1px] flex-1 rounded-full transition-colors duration-75"
          :class="
            index < playedBars
              ? dark
                ? 'bg-emerald-400'
                : 'bg-primary'
              : dark
                ? 'bg-white/20'
                : 'bg-muted-foreground/30'
          "
          :style="{ height: `${Math.max(3, Math.round(peak * 26))}px` }"
          aria-hidden="true"
        />
      </div>
      <p
        class="mt-0.5 flex items-center justify-between text-[10px] tabular-nums"
        :class="dark ? 'text-neutral-400' : 'text-muted-foreground'"
      >
        <span v-if="failed">Áudio indisponível</span>
        <span v-else>Mensagem de áudio</span>
        <span>{{ formatAudioTime(currentTime) }} / {{ formatAudioTime(duration) }}</span>
      </p>
    </div>

    <Select
      :model-value="String(playbackRate)"
      :options="rateOptions"
      aria-label="Velocidade do áudio"
      :disabled="failed"
      :dark="dark"
      @update:model-value="onRateChange"
    />

    <audio
      ref="audioEl"
      :src="resolvedSrc"
      preload="metadata"
      class="hidden"
      @loadedmetadata="onLoadedMetadata"
      @timeupdate="onTimeUpdate"
      @play="onPlay"
      @pause="onPause"
      @ended="onEnded"
      @error="onError"
    />
  </div>
</template>
