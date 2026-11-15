<script setup lang="ts">
import { ref } from 'vue'
import { Eye, EyeOff } from '@lucide/vue'
import Input from '@/shared/components/ui/Input.vue'
import Button from '@/shared/components/ui/Button.vue'
import { cn } from '@/shared/utils/cn'

withDefaults(
  defineProps<{
    modelValue?: string
    placeholder?: string
    class?: string
    disabled?: boolean
    name?: string
    autocomplete?: string
    maxlength?: number
    ariaDescribedby?: string
  }>(),
  { autocomplete: 'current-password' },
)

const emit = defineEmits<{ (e: 'update:modelValue', v: string): void }>()

const visible = ref(false)
</script>

<template>
  <div :class="cn('relative', $props.class)">
    <Input
      :model-value="modelValue"
      :placeholder="placeholder"
      :disabled="disabled"
      :name="name"
      :autocomplete="autocomplete"
      :maxlength="maxlength"
      :aria-describedby="ariaDescribedby"
      :type="visible ? 'text' : 'password'"
      class="pr-11"
      @update:model-value="emit('update:modelValue', $event)"
    />
    <Button
      type="button"
      variant="ghost"
      size="icon-sm"
      class="text-muted-foreground absolute top-1/2 right-1 -translate-y-1/2"
      :aria-label="visible ? 'Ocultar senha' : 'Mostrar senha'"
      :aria-pressed="visible"
      @click="visible = !visible"
    >
      <Eye v-if="!visible" class="h-4 w-4" />
      <EyeOff v-else class="h-4 w-4" />
    </Button>
  </div>
</template>
