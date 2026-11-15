<script setup lang="ts">
import { computed, provide, useId } from 'vue'
import Label from '@/shared/components/ui/Label.vue'
import { fieldContextKey } from '@/shared/components/ui/form-field.context'
import { cn } from '@/shared/utils/cn'

const props = defineProps<{ label: string; error?: string; hint?: string; class?: string }>()

const id = useId()
const errorId = `${id}-error`
const hintId = `${id}-hint`
const describedBy = computed(() => {
  if (props.error) return errorId
  if (props.hint) return hintId
  return undefined
})

provide(fieldContextKey, {
  id,
  describedBy,
  invalid: computed(() => Boolean(props.error)),
})
</script>

<template>
  <div :class="cn('space-y-1.5', $props.class)">
    <div class="flex items-center justify-between gap-2">
      <Label :for="id">{{ label }}</Label>
      <slot name="action" />
    </div>
    <slot />
    <p v-if="error" :id="errorId" class="text-destructive text-xs">{{ error }}</p>
    <p v-else-if="hint" :id="hintId" class="text-muted-foreground text-xs">{{ hint }}</p>
  </div>
</template>
