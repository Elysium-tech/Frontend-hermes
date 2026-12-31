<script setup lang="ts">
import { computed } from 'vue'
import type { ChatConnectionStatus } from '@/features/chat/services/chat.socket'
import { cn } from '@/shared/utils/cn'

const props = defineProps<{ connection: ChatConnectionStatus }>()

const state = computed(() => {
  switch (props.connection) {
    case 'connected':
      return null
    case 'error':
      return {
        label: 'Conexão instável',
        dot: 'bg-presence-dnd',
        tone: 'text-presence-dnd bg-presence-dnd/10',
      }
    default:
      return {
        label: 'Sem conexão',
        dot: 'bg-presence-offline',
        tone: 'text-muted-foreground bg-muted',
      }
  }
})
</script>

<template>
  <Transition name="conn-pill">
    <span
      v-if="state"
      :class="cn('inline-flex h-7 items-center gap-1.5 rounded-full px-2.5 text-[11px] font-semibold', state.tone)"
      role="status"
      aria-live="polite"
    >
      <span :class="cn('h-1.5 w-1.5 rounded-full', state.dot)" />
      {{ state.label }}
    </span>
  </Transition>
</template>

<style scoped>
.conn-pill-enter-active,
.conn-pill-leave-active {
  transition:
    opacity 180ms var(--ease-out, cubic-bezier(0.23, 1, 0.32, 1)),
    transform 180ms var(--ease-out, cubic-bezier(0.23, 1, 0.32, 1));
}

.conn-pill-enter-from,
.conn-pill-leave-to {
  opacity: 0;
  transform: translateY(-4px);
}

@media (prefers-reduced-motion: reduce) {
  .conn-pill-enter-active,
  .conn-pill-leave-active {
    transition: opacity 150ms ease;
  }

  .conn-pill-enter-from,
  .conn-pill-leave-to {
    transform: none;
  }
}
</style>
