<script setup lang="ts">
import { Plus } from '@lucide/vue'
import type { Guild } from '@/features/servers/types/server.schema'
import { cn } from '@/shared/utils/cn'

defineProps<{ guilds: Guild[]; activeGuildId: string }>()
const emit = defineEmits<{ (e: 'select', id: string): void; (e: 'create'): void }>()
</script>

<template>
  <nav class="bg-card border-border flex w-[72px] shrink-0 flex-col items-center gap-2 overflow-y-auto border-r py-3 scrollbar-thin">
    <div
      class="bg-primary text-primary-foreground flex h-12 w-12 cursor-pointer items-center justify-center rounded-2xl font-bold transition-all hover:rounded-xl"
      title="Hermes"
    >
      H
    </div>
    <div class="bg-border h-px w-8" />
    <p v-if="!guilds.length" class="text-muted-foreground px-1 text-center text-[10px]">Sem servidores</p>
    <button
      v-for="g in guilds"
      :key="g.id"
      :title="g.name"
      :class="cn(
        'bg-muted text-muted-foreground group relative flex h-12 w-12 items-center justify-center rounded-full font-bold transition-all hover:rounded-2xl hover:bg-accent hover:text-accent-foreground',
        g.id === activeGuildId && 'bg-accent text-accent-foreground rounded-2xl',
      )"
      @click="emit('select', g.id)"
    >
      <span
        v-if="g.id === activeGuildId"
        class="bg-foreground absolute -left-4 h-10 w-1 rounded-r-full"
      />
      <span>{{ g.short }}</span>
      <span
        class="bg-popover text-popover-foreground border-border pointer-events-none absolute left-16 z-50 hidden rounded-md border px-2 py-1 text-xs whitespace-nowrap group-hover:block"
      >
        {{ g.name }}
      </span>
    </button>
    <button
      title="Criar servidor"
      aria-label="Criar servidor"
      class="bg-muted text-muted-foreground hover:bg-accent hover:text-accent-foreground flex h-12 w-12 items-center justify-center rounded-full transition-all hover:rounded-2xl"
      @click="emit('create')"
    >
      <Plus class="h-5 w-5" />
    </button>
  </nav>
</template>
