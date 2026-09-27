<script setup lang="ts">
import { cn } from '@/shared/utils/cn'
import { STATUS_OPTIONS, type BackendStatus } from '@/features/profile/types/profile.schema'

defineProps<{ modelValue?: BackendStatus | string; class?: string; disabled?: boolean }>()

const emit = defineEmits<{ (e: 'update:modelValue', v: BackendStatus): void }>()
</script>

<template>
  <div :class="cn('flex flex-wrap gap-2', $props.class)">
    <button
      v-for="opt in STATUS_OPTIONS"
      :key="opt.value"
      type="button"
      :disabled="disabled"
      :class="cn(
        'rounded-full border border-border px-3 py-1.5 text-xs font-semibold transition-colors',
        modelValue === opt.value
          ? 'bg-primary text-primary-foreground'
          : 'bg-background text-muted-foreground hover:text-foreground',
      )"
      @click="emit('update:modelValue', opt.value)"
    >
      {{ opt.label }}
    </button>
  </div>
</template>
