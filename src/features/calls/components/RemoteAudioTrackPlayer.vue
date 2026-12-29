<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'

const props = defineProps<{
  track: MediaStreamTrack
  volume: number
  muted: boolean
}>()

const audioEl = ref<HTMLAudioElement | null>(null)

function applyVolume() {
  const element = audioEl.value
  if (!element) return
  element.volume = Math.min(1, Math.max(0, props.volume))
  element.muted = props.muted
}

function syncTrack() {
  const element = audioEl.value
  if (!element) return
  element.srcObject = new MediaStream([props.track])
  applyVolume()
  void element.play().catch(() => undefined)
}

function resume() {
  const element = audioEl.value
  if (!element || element.muted) return
  applyVolume()
  if (element.paused) void element.play().catch(() => undefined)
}

watch(() => props.track, syncTrack, { flush: 'post' })
watch([() => props.volume, () => props.muted], applyVolume)
watch(
  () => props.muted,
  (muted) => {
    if (!muted) resume()
  },
)

onMounted(() => {
  syncTrack()
  window.addEventListener('pointerdown', resume)
  window.addEventListener('keydown', resume)
})

onBeforeUnmount(() => {
  window.removeEventListener('pointerdown', resume)
  window.removeEventListener('keydown', resume)
  const element = audioEl.value
  if (element) {
    element.pause()
    element.srcObject = null
  }
})
</script>

<template>
  <audio ref="audioEl" autoplay playsinline class="hidden" />
</template>
