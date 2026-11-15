<script setup lang="ts">
import { computed } from 'vue'
import { Loader2 } from '@lucide/vue'
import { cn } from '@/shared/utils/cn'
import { buttonVariants, type ButtonSize, type ButtonVariant } from '@/shared/components/ui/button.variants'

const props = withDefaults(
  defineProps<{
    variant?: ButtonVariant
    size?: ButtonSize
    class?: string
    type?: 'button' | 'submit' | 'reset'
    loading?: boolean
    disabled?: boolean
  }>(),
  { type: 'button', variant: 'default', size: 'default' },
)

const cls = computed(() =>
  cn(buttonVariants({ variant: props.variant, size: props.size }), props.class),
)
</script>

<template>
  <button
    :type="props.type"
    :class="cls"
    :disabled="props.disabled || props.loading"
    :aria-busy="props.loading || undefined"
  >
    <Loader2 v-if="props.loading" class="animate-spin" />
    <slot />
  </button>
</template>
