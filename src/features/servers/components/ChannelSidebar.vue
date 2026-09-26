<script setup lang="ts">
import { ChevronDown, Hash, Volume2, Plus, Settings, Headphones, Mic } from '@lucide/vue'
import type { Server } from '@/features/servers/types/server.schema'
import { cn } from '@/shared/utils/cn'
import Avatar from '@/shared/components/ui/Avatar.vue'

defineProps<{ server: Server | null; activeChannelId: string }>()
const emit = defineEmits<{ (e: 'select', id: string): void }>()

function iconFor(icon: string) {
  return icon === 'volume' ? Volume2 : Hash
}
</script>

<template>
  <aside class="bg-card border-border flex w-60 shrink-0 flex-col border-r">
    <button class="border-border text-foreground flex h-12 items-center justify-between border-b px-4 text-[15px] font-bold shadow-sm">
      <span class="flex items-center gap-1">{{ server?.name ?? '...' }}</span>
      <ChevronDown class="text-muted-foreground h-4 w-4" />
    </button>

    <div class="flex-1 overflow-y-auto px-2 py-2 scrollbar-thin">
      <div v-for="group in server?.groups ?? []" :key="group.id" class="mb-4">
        <div v-if="group.label" class="mb-1 flex items-center justify-between px-2">
          <span class="text-muted-foreground flex items-center gap-1 text-[11px] font-bold tracking-wide">
            {{ group.label }}
            <ChevronDown class="h-3 w-3" />
          </span>
          <Plus class="text-muted-foreground hover:text-foreground h-4 w-4 cursor-pointer" />
        </div>
        <button
          v-for="ch in group.channels"
          :key="ch.id"
          :class="cn(
            'text-muted-foreground hover:bg-accent hover:text-accent-foreground mb-0.5 flex w-full items-center gap-1.5 rounded-md px-2 py-1.5 text-left text-[14px]',
            activeChannelId === ch.id && 'bg-accent text-accent-foreground',
          )"
          @click="emit('select', ch.id)"
        >
          <component :is="iconFor(ch.icon)" class="h-4 w-4 shrink-0 opacity-70" />
          <span class="truncate">{{ ch.name }}</span>
        </button>
      </div>
    </div>

    <div class="bg-muted flex items-center gap-2 px-2 py-2">
      <Avatar fallback="JO" status="invisible" class="h-8 w-8 text-xs" />
      <div class="min-w-0 flex-1 leading-tight">
        <p class="text-foreground truncate text-[13px] font-semibold">João</p>
        <p class="text-muted-foreground text-[11px]">Invisível</p>
      </div>
      <Mic class="text-muted-foreground hover:text-foreground h-4 w-4 cursor-pointer" />
      <Headphones class="text-muted-foreground hover:text-foreground h-4 w-4 cursor-pointer" />
      <Settings class="text-muted-foreground hover:text-foreground h-4 w-4 cursor-pointer" />
    </div>
  </aside>
</template>
