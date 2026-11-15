<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink, type RouteLocationRaw } from 'vue-router'
import { cn } from '@/shared/utils/cn'
import { buttonVariants, type ButtonSize, type ButtonVariant } from '@/shared/components/ui/button.variants'

const props = withDefaults(
  defineProps<{
    to: RouteLocationRaw
    variant?: ButtonVariant
    size?: ButtonSize
    class?: string
  }>(),
  { variant: 'default', size: 'default' },
)

const cls = computed(() =>
  cn(buttonVariants({ variant: props.variant, size: props.size }), props.class),
)
</script>

<template>
  <RouterLink :to="props.to" :class="cls">
    <slot />
  </RouterLink>
</template>
