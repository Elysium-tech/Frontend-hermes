<script setup lang="ts">
import { cn } from '@/shared/utils/cn'
import { STATUS_OPTIONS, type BackendStatus } from '@/features/profile/types/profile.schema'

defineProps<{ modelValue?: BackendStatus | string; class?: string; disabled?: boolean }>()

const emit = defineEmits<{ (e: 'update:modelValue', v: BackendStatus): void }>()
</script>

<template>
  <div :class="cn('flex flex-wrap gap-2', $props.class)">
    <button
      v-for="option in STATUS_OPTIONS"
      :key="option.value"
      type="button"
      :disabled="disabled"
      :aria-pressed="modelValue === option.value"
      :class="
        cn(
          'focus-brand border-border rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors',
          modelValue === option.value
            ? 'bg-primary text-primary-foreground border-transparent'
            : 'bg-background text-muted-foreground hover:text-foreground',
        )
      "
      @click="emit('update:modelValue', option.value)"
    >
      {{ option.label }}
    </button>
  </div>
</template>
