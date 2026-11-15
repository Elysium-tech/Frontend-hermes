<script setup lang="ts">
import { computed } from 'vue'
import { cva } from 'class-variance-authority'
import { cn } from '@/shared/utils/cn'

const badgeVariants = cva(
  'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold',
  {
    variants: {
      variant: {
        default: 'bg-primary text-primary-foreground',
        secondary: 'bg-secondary text-secondary-foreground',
        outline: 'border-border text-foreground border',
        brand: 'bg-brand-soft text-brand-text',
        success: 'bg-presence-online/15 text-presence-online',
      },
    },
    defaultVariants: { variant: 'default' },
  },
)

const props = defineProps<{
  variant?: 'default' | 'secondary' | 'outline' | 'brand' | 'success'
  class?: string
}>()
const cls = computed(() => cn(badgeVariants({ variant: props.variant }), props.class))
</script>

<template>
  <span :class="cls"><slot /></span>
</template>
