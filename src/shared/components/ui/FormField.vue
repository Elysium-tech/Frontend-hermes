<script setup lang="ts">
import Label from '@/shared/components/ui/Label.vue'
import { cn } from '@/shared/utils/cn'

defineProps<{ label: string; error?: string; hint?: string; class?: string }>()
</script>

<template>
  <div :class="cn('space-y-1.5', $props.class)">
    <Label>{{ label }}</Label>
    <slot />
    <p v-if="error" class="text-destructive text-xs">{{ error }}</p>
    <p v-else-if="hint" class="text-muted-foreground text-xs">{{ hint }}</p>
  </div>
</template>
