<script setup lang="ts">
import { computed } from 'vue'
import type { ChatConnectionStatus } from '@/features/chat/services/chat.socket'
import { cn } from '@/shared/utils/cn'

const props = defineProps<{ connection: ChatConnectionStatus }>()

const state = computed(() => {
  switch (props.connection) {
    case 'connected':
      return { label: 'Ao vivo', dot: 'bg-presence-online', tone: 'text-presence-online bg-presence-online/10' }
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
  <span
    :class="cn('inline-flex h-7 items-center gap-1.5 rounded-full px-2.5 text-[11px] font-semibold', state.tone)"
    role="status"
    aria-live="polite"
  >
    <span :class="cn('h-1.5 w-1.5 rounded-full', state.dot)" />
    {{ state.label }}
  </span>
</template>
