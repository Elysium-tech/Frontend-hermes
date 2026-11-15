<script setup lang="ts">
import { Check, ChevronRight } from '@lucide/vue'
import { cn } from '@/shared/utils/cn'

const props = defineProps<{ current: 1 | 2 | 3 }>()

const steps = ['E-mail', 'Código', 'Nova senha'] as const

function isDone(index: number) {
  return props.current > index + 1
}

function isActive(index: number) {
  return props.current === index + 1
}
</script>

<template>
  <ol class="mb-5 flex flex-wrap items-center gap-x-2 gap-y-1.5" aria-label="Etapas da recuperação de senha">
    <li v-for="(label, index) in steps" :key="label" class="flex items-center gap-2">
      <span
        :class="
          cn(
            'flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs transition-colors',
            isActive(index) && 'bg-brand-soft text-brand-text font-semibold',
            isDone(index) && 'text-muted-foreground',
            !isActive(index) && !isDone(index) && 'text-muted-foreground/70',
          )
        "
        :aria-current="isActive(index) ? 'step' : undefined"
      >
        <span
          :class="
            cn(
              'flex h-4 w-4 items-center justify-center rounded-full border text-[10px]',
              isActive(index) && 'border-brand-strong text-brand-text',
              isDone(index) && 'border-transparent bg-brand-soft text-brand-text',
              !isActive(index) && !isDone(index) && 'border-border',
            )
          "
        >
          <Check v-if="isDone(index)" class="h-2.5 w-2.5" />
          <span v-else>{{ index + 1 }}</span>
        </span>
        {{ label }}
      </span>
      <ChevronRight
        v-if="index < steps.length - 1"
        class="text-muted-foreground/40 h-3.5 w-3.5"
        aria-hidden="true"
      />
    </li>
  </ol>
</template>
