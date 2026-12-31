<script setup lang="ts">
import { computed } from 'vue'
import { Maximize2, MonitorUp } from '@lucide/vue'
import Avatar from '@/shared/components/ui/Avatar.vue'
import StreamVideo from '@/features/calls/components/StreamVideo.vue'
import { userColor } from '@/shared/utils/user-color'

const props = defineProps<{
  userId: string
  name?: string
  stream?: MediaStream | null
  screenStream?: MediaStream | null
  speaking?: boolean
  sharing?: boolean
  color?: string | null
}>()

const emit = defineEmits<{ (e: 'focus-share', userId: string): void }>()

const showDualScreen = computed(() =>
  Boolean(props.sharing && props.screenStream?.getVideoTracks().length),
)
const hasCameraVideo = computed(() => Boolean(props.stream?.getVideoTracks().length))

function label() {
  return props.name ?? props.userId.slice(0, 8)
}

function displayColor() {
  return userColor(props.userId || label(), props.color)
}
</script>

<template>
  <div
    class="relative overflow-hidden rounded-xl bg-neutral-900 transition-shadow"
    :class="speaking ? 'ring-2 ring-emerald-400' : 'ring-1 ring-white/10'"
  >
    <template v-if="showDualScreen">
      <StreamVideo
        :stream="screenStream"
        muted
        class="aspect-video w-full bg-black object-contain"
      />
      <!-- Mantém stream principal montado para preservar o áudio do participante. -->
      <div
        v-if="hasCameraVideo"
        class="absolute right-2 bottom-2 z-10 w-24 overflow-hidden rounded-lg bg-neutral-900 shadow-2xl ring-1 ring-white/25 sm:w-28"
      >
        <StreamVideo :stream="stream" class="aspect-video w-full object-cover" />
      </div>
      <StreamVideo v-else :stream="stream" class="pointer-events-none absolute h-0 w-0 opacity-0" />
    </template>
    <template v-else>
      <StreamVideo
        :stream="stream"
        class="aspect-video w-full object-cover"
        :class="!stream && 'opacity-0'"
      />
      <div v-if="!stream" class="absolute inset-0 flex flex-col items-center justify-center gap-2">
        <Avatar :fallback="label().slice(0, 2).toUpperCase()" class="h-16 w-16 text-lg" />
        <p class="text-sm font-semibold" :style="{ color: displayColor() }">
          {{ label() }}
        </p>
      </div>
    </template>

    <div
      class="absolute bottom-2 left-2 flex items-center gap-2 rounded-md bg-black/60 px-2 py-1 text-xs"
    >
      <span class="font-semibold" :style="{ color: displayColor() }">
        {{ label() }}
      </span>
    </div>

    <span
      v-if="sharing"
      class="absolute top-2 left-2 inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2 py-1 text-[11px] font-semibold text-emerald-300"
    >
      <MonitorUp class="h-3.5 w-3.5" />
      Ao vivo
    </span>
    <button
      v-if="sharing"
      type="button"
      class="focus-brand absolute top-2 right-2 flex h-8 w-8 items-center justify-center rounded-lg bg-black/60 text-white transition hover:bg-black/80"
      :aria-label="`Ver tela de ${label()} em tela cheia`"
      :title="`Focar tela de ${label()}`"
      @click="emit('focus-share', userId)"
    >
      <Maximize2 class="h-4 w-4" />
    </button>
  </div>
</template>
