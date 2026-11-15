<script setup lang="ts">
import { computed } from 'vue'
import HermesMark from '@/shared/components/HermesMark.vue'
import { cn } from '@/shared/utils/cn'

const props = withDefaults(
  defineProps<{ size?: 'sm' | 'md' | 'lg'; wordmark?: boolean; class?: string }>(),
  { size: 'md', wordmark: true },
)

const markClass = computed(
  () => ({ sm: 'h-5', md: 'h-7', lg: 'h-9' })[props.size],
)
const textClass = computed(
  () => ({ sm: 'text-base', md: 'text-lg', lg: 'text-xl' })[props.size],
)
</script>

<template>
  <span :class="cn('inline-flex items-center gap-2', $props.class)">
    <HermesMark :class="markClass" />
    <span
      v-if="wordmark"
      :class="cn('text-foreground font-bold tracking-tight', textClass)"
    >
      Hermes
    </span>
  </span>
</template>
