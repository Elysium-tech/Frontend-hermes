<script setup lang="ts">
import { computed } from 'vue'
import { Check, Loader2, Pause, Play, Trash2 } from '@lucide/vue'
import { formatAudioTime } from '@/features/chat/services/audio-media'
import { vTooltip } from '@/shared/components/ui/tooltip'

const props = withDefaults(
  defineProps<{
    elapsedMs: number
    levels: number[]
    paused?: boolean
    uploading?: boolean
    dark?: boolean
  }>(),
  { paused: false, uploading: false, dark: false },
)

const emit = defineEmits<{
  (e: 'cancel'): void
  (e: 'toggle-pause'): void
  (e: 'send'): void
}>()

const statusLabel = computed(() => {
  if (props.uploading) return 'Enviando áudio...'
  return props.paused ? 'Gravação pausada' : 'Gravando áudio'
})

const statusColor = computed(() => {
  if (props.uploading) return props.dark ? 'text-emerald-300' : 'text-muted-foreground'
  if (props.paused) return props.dark ? 'text-neutral-400' : 'text-muted-foreground'
  return props.dark ? 'text-red-300' : 'text-destructive'
})
</script>

<template>
  <div
    class="flex min-h-11 w-full items-center gap-2 rounded-xl border px-2 py-1.5"
    :class="dark ? 'border-white/10 bg-white/[0.04]' : 'border-border bg-background shadow-sm'"
  >
    <button
      v-if="!uploading"
      type="button"
      v-tooltip="'Cancelar gravação'"
      class="focus-brand flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full transition-colors"
      :class="
        dark
          ? 'text-neutral-400 hover:bg-red-500/15 hover:text-red-300'
          : 'text-muted-foreground hover:bg-destructive/10 hover:text-destructive'
      "
      aria-label="Cancelar gravação de áudio"
      @click="emit('cancel')"
    >
      <Trash2 class="h-4 w-4" />
    </button>

    <span
      v-if="!uploading"
      class="relative flex h-8 w-8 shrink-0 items-center justify-center"
      aria-hidden="true"
    >
      <span
        v-if="!paused"
        class="bg-destructive absolute h-6 w-6 animate-ping rounded-full opacity-20"
      />
      <span
        class="relative flex h-7 w-7 items-center justify-center rounded-full"
        :class="paused ? (dark ? 'bg-white/10' : 'bg-muted') : 'bg-destructive/10'"
      >
        <span
          class="h-2.5 w-2.5 rounded-full"
          :class="paused ? 'bg-muted-foreground' : 'bg-destructive'"
        />
      </span>
    </span>
    <Loader2
      v-else
      class="h-4 w-4 shrink-0 animate-spin"
      :class="dark ? 'text-emerald-400' : 'text-brand'"
    />

    <div class="min-w-0 flex-1">
      <div class="flex items-center justify-between gap-2">
        <span class="truncate text-[11px] font-semibold tracking-wide uppercase" :class="statusColor">
          {{ statusLabel }}
        </span>
        <span
          class="shrink-0 text-[11px] font-semibold tabular-nums"
          :class="dark ? 'text-neutral-200' : 'text-foreground'"
        >
          {{ uploading ? '' : formatAudioTime(elapsedMs / 1000) }}
        </span>
      </div>

      <div
        v-if="!uploading"
        class="mt-1 flex h-5 items-center gap-[2px] transition-opacity"
        :class="paused && 'opacity-45'"
        role="img"
        :aria-label="paused ? 'Onda do áudio pausada' : 'Onda do áudio sendo gravada'"
      >
        <span
          v-for="(level, index) in levels"
          :key="index"
          class="min-w-[1px] flex-1 rounded-full transition-[height,background-color] duration-[var(--motion-duration-instant)]"
          :class="dark ? 'bg-emerald-400' : 'bg-primary'"
          :style="{ height: `${Math.max(3, Math.round(level * 20))}px` }"
        />
      </div>
      <div
        v-else
        class="mt-1.5 h-3 overflow-hidden rounded-full"
        :class="dark ? 'bg-white/10' : 'bg-muted'"
        aria-hidden="true"
      >
        <div
          class="h-full w-1/2 animate-pulse rounded-full"
          :class="dark ? 'bg-emerald-400' : 'bg-primary'"
        />
      </div>
    </div>

    <template v-if="!uploading">
      <button
        type="button"
        v-tooltip="paused ? 'Continuar gravação' : 'Pausar gravação'"
        class="focus-brand flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full transition-colors"
        :class="
          dark
            ? 'bg-white/10 text-neutral-200 hover:bg-white/20'
            : 'bg-muted text-foreground hover:bg-accent'
        "
        :aria-label="paused ? 'Continuar gravação de áudio' : 'Pausar gravação de áudio'"
        @click="emit('toggle-pause')"
      >
        <Play v-if="paused" class="h-4 w-4" />
        <Pause v-else class="h-4 w-4" />
      </button>

      <button
        type="button"
        v-tooltip="'Enviar áudio'"
        class="focus-brand flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full transition-colors"
        :class="
          dark
            ? 'bg-emerald-500 text-neutral-950 hover:bg-emerald-400'
            : 'bg-primary text-primary-foreground hover:bg-primary/90'
        "
        aria-label="Enviar gravação de áudio"
        @click="emit('send')"
      >
        <Check class="h-4 w-4" />
      </button>
    </template>
  </div>
</template>
