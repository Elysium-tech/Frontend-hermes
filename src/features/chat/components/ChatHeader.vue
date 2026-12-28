<script setup lang="ts">
import { Hash, PanelLeft, Phone, Users } from '@lucide/vue'
import ThemeToggle from '@/shared/components/ThemeToggle.vue'
import ConnectionPill from '@/features/chat/components/ConnectionPill.vue'
import { vTooltip } from '@/shared/components/ui/tooltip'
import type { ChatConnectionStatus } from '@/features/chat/services/chat.socket'

defineProps<{
  channelName: string
  topic?: string
  connection: ChatConnectionStatus
  membersOpen?: boolean
}>()

const emit = defineEmits<{
  (e: 'toggle-members'): void
  (e: 'toggle-channels'): void
  (e: 'start-call'): void
}>()
</script>

<template>
  <header class="bg-background border-border flex h-14 shrink-0 items-center gap-2 border-b px-3 sm:px-4">
    <button
      type="button"
      class="focus-brand text-muted-foreground hover:bg-accent hover:text-foreground flex h-10 w-10 items-center justify-center rounded-lg md:hidden"
      aria-label="Abrir canais"
      @click="emit('toggle-channels')"
    >
      <PanelLeft class="h-5 w-5" />
    </button>

    <Hash class="text-muted-foreground h-5 w-5 shrink-0" />
    <span class="text-foreground truncate text-[15px] font-bold">{{ channelName }}</span>

    <span
      v-if="topic"
      class="text-muted-foreground border-border ml-2 hidden min-w-0 truncate border-l pl-3 text-[13px] xl:block"
    >
      {{ topic }}
    </span>

    <div class="ml-auto flex shrink-0 items-center gap-1">
      <ConnectionPill :connection="connection" class="mr-1" />
      <button
        type="button"
        class="focus-brand text-muted-foreground hover:bg-accent hover:text-foreground hidden h-10 w-10 items-center justify-center rounded-lg sm:flex"
        aria-label="Iniciar chamada de voz"
        v-tooltip="'Iniciar chamada'"
        @click="emit('start-call')"
      >
        <Phone class="h-5 w-5" />
      </button>
      <button
        type="button"
        class="focus-brand text-muted-foreground hover:bg-accent hover:text-foreground flex h-10 w-10 items-center justify-center rounded-lg"
        :aria-label="membersOpen ? 'Ocultar membros' : 'Mostrar membros'"
        :aria-expanded="membersOpen"
        v-tooltip="'Membros'"
        @click="emit('toggle-members')"
      >
        <Users class="h-5 w-5" />
      </button>
      <ThemeToggle />
    </div>
  </header>
</template>
