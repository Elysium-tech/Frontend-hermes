<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import Avatar from '@/shared/components/ui/Avatar.vue'

const props = defineProps<{ userId: string; name?: string; stream?: MediaStream }>()

const videoEl = ref<HTMLVideoElement | null>(null)

function syncStream() {
  if (videoEl.value) videoEl.value.srcObject = props.stream ?? null
}

onMounted(syncStream)
watch(() => props.stream, syncStream)
</script>

<template>
  <div class="relative overflow-hidden rounded-xl bg-neutral-900 ring-1 ring-white/10">
    <video
      ref="videoEl"
      autoplay
      playsinline
      class="aspect-video w-full object-cover"
      :class="!stream && 'opacity-0'"
    />
    <div v-if="!stream" class="absolute inset-0 flex flex-col items-center justify-center gap-2">
      <Avatar :fallback="(name ?? userId).slice(0, 2).toUpperCase()" class="h-16 w-16 text-lg" />
      <p class="text-sm text-neutral-300">{{ name ?? userId.slice(0, 8) }}</p>
    </div>
    <div class="absolute bottom-2 left-2 rounded-md bg-black/60 px-2 py-1 text-xs text-white">
      {{ name ?? userId.slice(0, 8) }}
    </div>
  </div>
</template>
