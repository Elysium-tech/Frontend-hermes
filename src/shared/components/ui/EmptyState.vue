<script setup lang="ts">
import type { Component } from 'vue'
import { cn } from '@/shared/utils/cn'

defineProps<{
  icon?: Component
  title: string
  description?: string
  class?: string
}>()
</script>

<template>
  <div :class="cn('flex flex-col items-center justify-center px-6 py-12 text-center', $props.class)">
    <span
      v-if="icon"
      class="bg-brand-soft text-brand-text mb-4 flex h-12 w-12 items-center justify-center rounded-2xl"
    >
      <component :is="icon" class="h-6 w-6" />
    </span>
    <p class="text-foreground text-base font-semibold">{{ title }}</p>
    <p v-if="description" class="text-muted-foreground mt-1 max-w-sm text-sm">{{ description }}</p>
    <div v-if="$slots.default" class="mt-4">
      <slot />
    </div>
  </div>
</template>
