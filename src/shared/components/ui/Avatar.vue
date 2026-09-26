<script setup lang="ts">
import { cn } from '@/shared/utils/cn'

defineProps<{ src?: string; alt?: string; fallback?: string; class?: string; status?: 'online' | 'idle' | 'dnd' | 'offline' | 'invisible' }>()

const statusColor: Record<string, string> = {
  online: 'bg-emerald-500',
  idle: 'bg-yellow-400',
  dnd: 'bg-red-500',
  offline: 'bg-zinc-500',
  invisible: 'bg-zinc-600',
}
</script>

<template>
  <span class="relative inline-flex shrink-0">
    <span :class="cn('bg-muted text-muted-foreground flex h-10 w-10 items-center justify-center overflow-hidden rounded-full text-sm font-bold', $props.class)">
      <img v-if="src" :src="src" :alt="alt ?? fallback ?? 'avatar'" class="h-full w-full object-cover" />
      <span v-else>{{ (fallback ?? '?').slice(0, 2).toUpperCase() }}</span>
    </span>
    <span
      v-if="status"
      :class="cn('border-card absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 rounded-full border-[3px]', statusColor[status])"
    />
  </span>
</template>
