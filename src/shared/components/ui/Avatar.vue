<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { cn } from '@/shared/utils/cn'
import { resolveMediaUrl } from '@/features/chat/services/audio-media'

const props = defineProps<{
  src?: string
  alt?: string
  fallback?: string
  class?: string
  status?: 'online' | 'idle' | 'dnd' | 'offline' | 'invisible'
}>()

const imageFailed = ref(false)
const resolvedSrc = computed(() => (props.src ? resolveMediaUrl(props.src) : ''))

watch(resolvedSrc, () => {
  imageFailed.value = false
})

const statusColor: Record<string, string> = {
  online: 'bg-presence-online',
  idle: 'bg-presence-idle',
  dnd: 'bg-presence-dnd',
  offline: 'bg-presence-offline',
  invisible: 'bg-presence-offline',
}
</script>

<template>
  <span class="relative inline-flex shrink-0">
    <span
      :class="
        cn(
          'bg-muted text-muted-foreground flex h-10 w-10 items-center justify-center overflow-hidden rounded-full text-sm font-bold',
          $props.class,
        )
      "
    >
      <img
        v-if="resolvedSrc && !imageFailed"
        :src="resolvedSrc"
        :alt="alt ?? fallback ?? 'avatar'"
        class="h-full w-full object-cover"
        @error="imageFailed = true"
      />
      <span v-else>{{ (fallback ?? '?').slice(0, 2).toUpperCase() }}</span>
    </span>
    <span
      v-if="status"
      :class="
        cn(
          'border-card absolute -right-0.5 -bottom-0.5 h-3.5 w-3.5 rounded-full border-[3px]',
          statusColor[status],
        )
      "
    />
  </span>
</template>
