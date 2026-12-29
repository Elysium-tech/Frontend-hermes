<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import { onClickOutside } from '@vueuse/core'
import type { Component } from 'vue'
import { cn } from '@/shared/utils/cn'

export interface ContextMenuItem {
  label: string
  icon?: Component
  danger?: boolean
  onSelect: () => void
}

const props = defineProps<{
  open: boolean
  x: number
  y: number
  items: ContextMenuItem[]
}>()

const emit = defineEmits<{
  (e: 'close'): void
}>()

const menuRef = ref<HTMLElement | null>(null)
onClickOutside(menuRef, () => {
  if (props.open) emit('close')
})

function onKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape' && props.open) {
    emit('close')
  }
}

onMounted(() => window.addEventListener('keydown', onKeydown))
onUnmounted(() => window.removeEventListener('keydown', onKeydown))
</script>

<template>
  <Teleport to="body">
    <Transition
      enter-active-class="transition-[opacity,transform] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)]"
      enter-from-class="opacity-0 scale-95 motion-reduce:scale-100"
      enter-to-class="opacity-100 scale-100"
      leave-active-class="transition-[opacity,transform] duration-100 ease-[cubic-bezier(0.23,1,0.32,1)]"
      leave-from-class="opacity-100 scale-100"
      leave-to-class="opacity-0 scale-95 motion-reduce:scale-100"
    >
      <div
        v-if="open"
        ref="menuRef"
        role="menu"
        :style="{ left: `${x}px`, top: `${y}px`, transformOrigin: 'top left' }"
        class="bg-popover border-border fixed z-50 min-w-[180px] rounded-xl border p-1.5 shadow-xl"
        @contextmenu.prevent
      >
        <button
          v-for="item in items"
          :key="item.label"
          type="button"
          role="menuitem"
          :class="
            cn(
              'focus-brand flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm transition-colors duration-100',
              item.danger
                ? 'text-destructive hover:bg-destructive/10'
                : 'text-popover-foreground hover:bg-accent hover:text-accent-foreground',
            )
          "
          @click="
            () => {
              item.onSelect()
              emit('close')
            }
          "
        >
          <component :is="item.icon" v-if="item.icon" class="h-4 w-4 shrink-0" />
          <span>{{ item.label }}</span>
        </button>
      </div>
    </Transition>
  </Teleport>
</template>
