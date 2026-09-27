<script setup lang="ts">
import { cn } from '@/shared/utils/cn'

defineProps<{ class?: string; placeholder?: string; modelValue?: string; rows?: number }>()

const emit = defineEmits<{ (e: 'update:modelValue', v: string): void }>()
</script>

<template>
  <textarea
    :value="modelValue"
    :placeholder="placeholder"
    :rows="rows ?? 3"
    :class="cn('border-input bg-background placeholder:text-muted-foreground flex w-full rounded-md border px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring', $props.class)"
    @input="emit('update:modelValue', ($event.target as HTMLTextAreaElement).value)"
  />
</template>
