<script setup lang="ts">
import type { Guild } from '@/features/servers/types/server.schema'
import { cn } from '@/shared/utils/cn'

defineProps<{ guilds: Guild[] }>()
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
    <button
      v-for="g in guilds"
      :key="g.id"
      :title="g.name"
      :class="cn(
        'bg-muted text-muted-foreground group relative flex h-12 w-12 items-center justify-center rounded-full font-bold transition-all hover:rounded-2xl hover:bg-accent hover:text-accent-foreground',
        g.active && 'bg-accent text-accent-foreground rounded-2xl',
      )"
    >
      <span
        v-if="g.active"
        class="bg-foreground absolute -left-4 h-10 w-1 rounded-r-full"
      />
      <span>{{ g.short }}</span>
      <span
        class="bg-popover text-popover-foreground border-border pointer-events-none absolute left-16 z-50 hidden rounded-md border px-2 py-1 text-xs whitespace-nowrap group-hover:block"
      >
        {{ g.name }}
      </span>
    </button>
  </nav>
</template>
