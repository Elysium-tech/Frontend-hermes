<script setup lang="ts">
import { ref } from 'vue'
import { Eye, EyeOff } from '@lucide/vue'
import Input from '@/shared/components/ui/Input.vue'
import Button from '@/shared/components/ui/Button.vue'
import { cn } from '@/shared/utils/cn'

defineProps<{ modelValue?: string; placeholder?: string; class?: string; disabled?: boolean }>()

const emit = defineEmits<{ (e: 'update:modelValue', v: string): void }>()

const visible = ref(false)
</script>

<template>
  <div :class="cn('relative', $props.class)">
    <Input
      :model-value="modelValue"
      :placeholder="placeholder"
      :disabled="disabled"
      :type="visible ? 'text' : 'password'"
      class="pr-10"
      @update:model-value="emit('update:modelValue', $event)"
    />
    <Button
      type="button"
      variant="ghost"
      size="icon"
      class="text-muted-foreground absolute top-1/2 right-1 h-8 w-8 -translate-y-1/2"
      aria-label="Mostrar ou ocultar senha"
      @click="visible = !visible"
    >
      <Eye v-if="!visible" class="h-4 w-4" />
      <EyeOff v-else class="h-4 w-4" />
    </Button>
  </div>
</template>
