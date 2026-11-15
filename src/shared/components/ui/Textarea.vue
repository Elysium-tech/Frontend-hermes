<script setup lang="ts">
import { computed, inject } from 'vue'
import { fieldContextKey } from '@/shared/components/ui/form-field.context'
import { cn } from '@/shared/utils/cn'

defineProps<{ class?: string; placeholder?: string; modelValue?: string; rows?: number; maxlength?: number }>()

const emit = defineEmits<{ (e: 'update:modelValue', v: string): void }>()
const field = inject(fieldContextKey, null)
const describedBy = computed(() => field?.describedBy.value)
const invalid = computed(() => field?.invalid.value || undefined)
</script>

<template>
  <textarea
    :id="field?.id"
    :value="modelValue"
    :placeholder="placeholder"
    :rows="rows ?? 3"
    :maxlength="maxlength"
    :aria-describedby="describedBy"
    :aria-invalid="invalid"
    :class="
      cn(
        'border-input bg-background placeholder:text-muted-foreground focus-brand flex min-h-20 w-full rounded-lg border px-3 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-50',
        $props.class,
      )
    "
    @input="emit('update:modelValue', ($event.target as HTMLTextAreaElement).value)"
  />
</template>
