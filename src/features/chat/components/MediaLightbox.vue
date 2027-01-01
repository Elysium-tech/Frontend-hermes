<script setup lang="ts">
import { onBeforeUnmount, watch } from 'vue'
import { ExternalLink, X } from '@lucide/vue'

const props = defineProps<{
  open: boolean
  src: string
  alt?: string
}>()

const emit = defineEmits<{
  (e: 'close'): void
}>()

function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape' && props.open) {
    emit('close')
  }
}

watch(
  () => props.open,
  (isOpen) => {
    if (typeof window === 'undefined') return
    if (isOpen) {
      window.addEventListener('keydown', onKeydown)
    } else {
      window.removeEventListener('keydown', onKeydown)
    }
  },
  { immediate: true },
)

onBeforeUnmount(() => {
  if (typeof window !== 'undefined') {
    window.removeEventListener('keydown', onKeydown)
  }
})
</script>

<template>
  <Teleport to="body">
    <Transition name="lightbox">
      <div
        v-if="open && src"
        class="lightbox-backdrop fixed inset-0 z-[100] flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm"
        role="dialog"
        aria-modal="true"
        :aria-label="alt || 'Visualizar imagem'"
        @click.self="emit('close')"
      >
        <div class="lightbox-panel relative flex max-h-[90vh] max-w-[92vw] flex-col items-center gap-3">
          <div class="flex w-full items-center justify-end gap-2">
            <a
              :href="src"
              target="_blank"
              rel="noopener noreferrer"
              class="focus-brand inline-flex items-center gap-1.5 rounded-lg bg-white/10 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-white/20"
            >
              <ExternalLink class="h-3.5 w-3.5" />
              Abrir original
            </a>
            <button
              type="button"
              class="focus-brand flex h-8 w-8 items-center justify-center rounded-lg bg-white/10 text-white transition hover:bg-white/20"
              aria-label="Fechar visualização"
              @click="emit('close')"
            >
              <X class="h-4 w-4" />
            </button>
          </div>

          <img
            :src="src"
            :alt="alt || 'Imagem ampliada'"
            class="max-h-[82vh] max-w-[90vw] rounded-xl object-contain shadow-2xl"
          />
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.lightbox-enter-active,
.lightbox-leave-active {
  transition: opacity 200ms cubic-bezier(0.23, 1, 0.32, 1);
}

.lightbox-enter-active .lightbox-panel,
.lightbox-leave-active .lightbox-panel {
  transition:
    opacity 200ms cubic-bezier(0.23, 1, 0.32, 1),
    transform 220ms cubic-bezier(0.23, 1, 0.32, 1);
}

.lightbox-enter-from,
.lightbox-leave-to {
  opacity: 0;
}

.lightbox-enter-from .lightbox-panel,
.lightbox-leave-to .lightbox-panel {
  opacity: 0;
  transform: scale(0.95);
}

@media (prefers-reduced-motion: reduce) {
  .lightbox-enter-from .lightbox-panel,
  .lightbox-leave-to .lightbox-panel {
    transform: none;
  }
}
</style>
