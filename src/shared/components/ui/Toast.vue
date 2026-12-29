<script setup lang="ts">
import { computed, onBeforeUnmount, watch } from 'vue'
import { CircleAlert, CircleCheck, Info, X } from '@lucide/vue'
import { cn } from '@/shared/utils/cn'

const props = withDefaults(
  defineProps<{
    open: boolean
    title: string
    description?: string
    variant?: 'success' | 'error' | 'info'
    duration?: number
    class?: string
  }>(),
  { variant: 'success', duration: 4000 },
)

const emit = defineEmits<{ (e: 'close'): void }>()

const icon = computed(() => {
  if (props.variant === 'error') return CircleAlert
  if (props.variant === 'info') return Info
  return CircleCheck
})

const iconClass = computed(() => {
  if (props.variant === 'error') return 'bg-destructive/10 text-destructive'
  if (props.variant === 'info') return 'bg-primary/10 text-primary'
  return 'bg-presence-online/10 text-presence-online'
})

let timer: ReturnType<typeof setTimeout> | null = null
let startedAt = 0
let remaining = props.duration

function clearTimer() {
  if (timer) {
    clearTimeout(timer)
    timer = null
  }
}

function startTimer() {
  clearTimer()
  if (!props.open || props.duration <= 0) return
  remaining = props.duration
  startedAt = Date.now()
  timer = setTimeout(() => {
    timer = null
    emit('close')
  }, remaining)
}

function pauseTimer() {
  if (!timer) return
  remaining = Math.max(0, remaining - (Date.now() - startedAt))
  clearTimer()
}

function resumeTimer() {
  if (!props.open || timer || props.duration <= 0) return
  if (remaining <= 0) {
    emit('close')
    return
  }
  startedAt = Date.now()
  timer = setTimeout(() => {
    timer = null
    emit('close')
  }, remaining)
}

watch(
  () => props.open,
  (open) => {
    if (open) startTimer()
    else clearTimer()
  },
  { immediate: true },
)

onBeforeUnmount(clearTimer)
</script>

<template>
  <Teleport to="body">
    <Transition
      enter-active-class="transition duration-200 ease-out"
      enter-from-class="translate-y-2 opacity-0 sm:translate-x-3 sm:translate-y-0"
      enter-to-class="translate-x-0 translate-y-0 opacity-100"
      leave-active-class="transition duration-150 ease-in"
      leave-from-class="translate-x-0 opacity-100"
      leave-to-class="translate-y-1 opacity-0 sm:translate-x-3 sm:translate-y-0"
    >
      <div
        v-if="open"
        :role="variant === 'error' ? 'alert' : 'status'"
        :aria-live="variant === 'error' ? 'assertive' : 'polite'"
        :class="
          cn(
            'bg-card text-card-foreground border-border fixed top-4 right-4 z-[140] flex w-[min(22rem,calc(100vw-2rem))] items-start gap-3 rounded-xl border p-3.5 shadow-2xl sm:top-6 sm:right-6',
            props.class,
          )
        "
        @mouseenter="pauseTimer"
        @mouseleave="resumeTimer"
      >
        <span
          class="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg"
          :class="iconClass"
        >
          <component :is="icon" class="h-4 w-4" />
        </span>
        <div class="min-w-0 flex-1">
          <p class="text-sm leading-tight font-semibold">{{ title }}</p>
          <p v-if="description" class="text-muted-foreground mt-0.5 text-xs leading-snug">
            {{ description }}
          </p>
        </div>
        <button
          type="button"
          class="focus-brand text-muted-foreground hover:bg-accent hover:text-foreground -m-1 flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg transition-colors"
          aria-label="Fechar notificação"
          @click="emit('close')"
        >
          <X class="h-3.5 w-3.5" />
        </button>
      </div>
    </Transition>
  </Teleport>
</template>
