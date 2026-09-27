<script setup lang="ts">
import { cn } from '@/shared/utils/cn'

defineProps<{ class?: string }>()
</script>

<template>
  <div :class="cn('bg-card text-card-foreground rounded-xl border border-border shadow-sm', $props.class)">
    <slot />
  </div>
</template>
