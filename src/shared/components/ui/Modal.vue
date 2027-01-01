<script setup lang="ts">
import { computed, onBeforeUnmount, ref, useId, watch } from 'vue'
import { X } from '@lucide/vue'
import { useScrollLock } from '@vueuse/core'
import { cn } from '@/shared/utils/cn'

const props = withDefaults(
  defineProps<{
    open: boolean
    title: string
    description?: string
    side?: 'center' | 'left' | 'right'
    class?: string
  }>(),
  { side: 'center' },
)

const emit = defineEmits<{ (e: 'close'): void }>()

const dialog = ref<HTMLDialogElement | null>(null)
const titleId = useId()
const descriptionId = useId()
const scrollLocked = useScrollLock(typeof document === 'undefined' ? null : document.body)

const dialogClass = computed(() =>
  cn(
    'bg-card text-card-foreground border-border m-auto w-full max-w-lg overflow-hidden rounded-2xl border p-0 shadow-2xl backdrop:bg-black/60 backdrop:backdrop-blur-sm',
    props.side === 'center' && 'max-h-[85vh]',
    props.side === 'left' && 'm-0 ml-0 h-dvh max-h-none max-w-[85vw] rounded-none border-y-0 border-l-0 sm:w-80',
    props.side === 'right' && 'm-0 mr-0 ml-auto h-dvh max-h-none max-w-[85vw] rounded-none border-y-0 border-r-0 sm:w-80',
    props.class,
  ),
)

watch(
  () => props.open,
  (open) => {
    const el = dialog.value
    if (!el) return
    if (open && !el.open) {
      el.showModal()
      scrollLocked.value = true
    }
    if (!open && el.open) {
      el.close()
      scrollLocked.value = false
    }
  },
  { flush: 'post' },
)

function close() {
  emit('close')
}

function onCancel(event: Event) {
  event.preventDefault()
  close()
}

function onBackdrop(event: MouseEvent) {
  if (event.target === dialog.value) close()
}

onBeforeUnmount(() => {
  scrollLocked.value = false
})
</script>

<template>
  <Teleport to="body">
    <dialog
      ref="dialog"
      :data-side="side"
      :class="dialogClass"
      :aria-labelledby="titleId"
      :aria-describedby="description ? descriptionId : undefined"
      @cancel="onCancel"
      @click="onBackdrop"
    >
      <div class="flex h-full max-h-[inherit] flex-col">
        <header class="border-border flex items-start gap-3 border-b px-5 py-4">
          <div class="min-w-0 flex-1">
            <h2 :id="titleId" class="text-base leading-tight font-bold">{{ title }}</h2>
            <p v-if="description" :id="descriptionId" class="text-muted-foreground mt-1 text-xs">
              {{ description }}
            </p>
          </div>
          <button
            type="button"
            class="text-muted-foreground hover:bg-accent hover:text-foreground focus-brand -m-2 flex h-10 w-10 shrink-0 items-center justify-center rounded-lg"
            aria-label="Fechar"
            @click="close"
          >
            <X class="h-4 w-4" />
          </button>
        </header>
        <div
          :class="
            side === 'center'
              ? 'min-h-0 flex-1 overflow-y-auto px-5 py-4 scrollbar-thin'
              : 'min-h-0 flex-1 overflow-hidden'
          "
        >
          <slot />
        </div>
        <footer v-if="$slots.footer" class="border-border flex justify-end gap-2 border-t px-5 py-3">
          <slot name="footer" />
        </footer>
      </div>
    </dialog>
  </Teleport>
</template>

<style scoped>
dialog {
  opacity: 0;
  transform: scale(var(--motion-scale-soft));
  transition:
    opacity var(--motion-duration-fast) var(--motion-ease-out),
    transform var(--motion-duration-fast) var(--motion-ease-out),
    overlay var(--motion-duration-fast) allow-discrete,
    display var(--motion-duration-fast) allow-discrete;
}

dialog[data-side='left'] {
  transform: translateX(-100%);
  transition:
    opacity var(--motion-duration-base) var(--motion-ease-out),
    transform var(--motion-duration-base) var(--motion-ease-out),
    overlay var(--motion-duration-base) allow-discrete,
    display var(--motion-duration-base) allow-discrete;
}

dialog[data-side='right'] {
  transform: translateX(100%);
  transition:
    opacity var(--motion-duration-base) var(--motion-ease-out),
    transform var(--motion-duration-base) var(--motion-ease-out),
    overlay var(--motion-duration-base) allow-discrete,
    display var(--motion-duration-base) allow-discrete;
}

dialog[open] {
  opacity: 1;
  transform: scale(1) translateX(0);
  transition:
    opacity var(--motion-duration-base) var(--motion-ease-out),
    transform var(--motion-duration-base) var(--motion-ease-out),
    overlay var(--motion-duration-base) allow-discrete,
    display var(--motion-duration-base) allow-discrete;
}

dialog[open][data-side='left'],
dialog[open][data-side='right'] {
  transition:
    opacity var(--motion-duration-base) var(--motion-ease-out),
    transform var(--motion-duration-base) var(--motion-ease-out),
    overlay var(--motion-duration-base) allow-discrete,
    display var(--motion-duration-base) allow-discrete;
}

@starting-style {
  dialog[open] {
    opacity: 0;
    transform: scale(var(--motion-scale-soft));
  }
  dialog[open][data-side='left'] {
    opacity: 0;
    transform: translateX(-100%);
  }
  dialog[open][data-side='right'] {
    opacity: 0;
    transform: translateX(100%);
  }
}

dialog::backdrop {
  opacity: 0;
  transition:
    opacity var(--motion-duration-fast) var(--motion-ease-out),
    overlay var(--motion-duration-fast) allow-discrete,
    display var(--motion-duration-fast) allow-discrete;
}

dialog[open]::backdrop {
  opacity: 1;
  transition:
    opacity var(--motion-duration-base) var(--motion-ease-out),
    overlay var(--motion-duration-base) allow-discrete,
    display var(--motion-duration-base) allow-discrete;
}

@starting-style {
  dialog[open]::backdrop {
    opacity: 0;
  }
}
</style>
