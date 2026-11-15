<script setup lang="ts">
import { computed, inject } from 'vue'
import { fieldContextKey } from '@/shared/components/ui/form-field.context'
import { cn } from '@/shared/utils/cn'

const props = defineProps<{
  class?: string
  placeholder?: string
  modelValue?: string
  type?: string
  disabled?: boolean
  name?: string
  autocomplete?: string
  maxlength?: number
  inputmode?: 'text' | 'email' | 'numeric' | 'search' | 'url'
  ariaLabel?: string
  ariaDescribedby?: string
}>()

const emit = defineEmits<{ (e: 'update:modelValue', v: string): void }>()
const field = inject(fieldContextKey, null)
const describedBy = computed(
  () => [field?.describedBy.value, props.ariaDescribedby].filter(Boolean).join(' ') || undefined,
)
const invalid = computed(() => field?.invalid.value || undefined)
</script>

<template>
  <input
    :id="field?.id"
    :value="modelValue"
    :placeholder="placeholder"
    :type="type ?? 'text'"
    :disabled="disabled"
    :name="name"
    :autocomplete="autocomplete"
    :maxlength="maxlength"
    :inputmode="inputmode"
    :aria-label="ariaLabel"
    :aria-describedby="describedBy"
    :aria-invalid="invalid"
    :class="
      cn(
        'border-input bg-background placeholder:text-muted-foreground focus-brand flex h-10 w-full rounded-lg border px-3 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-50',
        $props.class,
      )
    "
    @input="emit('update:modelValue', ($event.target as HTMLInputElement).value)"
  />
</template>
