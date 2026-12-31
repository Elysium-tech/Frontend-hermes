<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'

const props = defineProps<{
  stream?: MediaStream | null
  muted?: boolean
}>()

const videoEl = ref<HTMLVideoElement | null>(null)

function syncStream() {
  const element = videoEl.value
  if (!element) return
  element.srcObject = props.stream ?? null
  if (props.stream) void element.play().catch(() => undefined)
}

onMounted(syncStream)
watch(() => props.stream, syncStream)

defineExpose({ videoEl })
</script>

<template>
  <video ref="videoEl" autoplay playsinline :muted="muted" />
</template>
