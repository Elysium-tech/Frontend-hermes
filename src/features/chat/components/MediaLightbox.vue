<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { ChevronLeft, ChevronRight, Download, ImageOff, RefreshCw, X, ZoomIn, ZoomOut } from '@lucide/vue'
import { resolveMediaUrl } from '@/features/chat/services/audio-media'

export interface LightboxItem {
  src: string
  alt?: string
}

const props = withDefaults(
  defineProps<{
    open: boolean
    items: LightboxItem[]
    initialIndex?: number
  }>(),
  {
    initialIndex: 0,
  },
)

const emit = defineEmits<{
  (e: 'close'): void
}>()

const currentIndex = ref(0)
const zoomed = ref(false)
const imageError = ref(false)
const retryNonce = ref(0)
const failedThumbs = ref<Record<number, boolean>>({})

const hasMultiple = computed(() => props.items.length > 1)
const activeItem = computed(() => props.items[currentIndex.value] ?? null)
const activeSrc = computed(() => {
  const base = resolveMediaUrl(activeItem.value?.src)
  if (!base) return ''
  if (retryNonce.value <= 0) return base
  return `${base}${base.includes('?') ? '&' : '?'}retry=${retryNonce.value}`
})

function retryImage() {
  imageError.value = false
  retryNonce.value += 1
}

function clampIndex(idx: number): number {
  if (!props.items.length) return 0
  return Math.max(0, Math.min(props.items.length - 1, idx))
}

function goPrev() {
  if (!hasMultiple.value) return
  zoomed.value = false
  currentIndex.value =
    (currentIndex.value - 1 + props.items.length) % props.items.length
}

function goNext() {
  if (!hasMultiple.value) return
  zoomed.value = false
  currentIndex.value = (currentIndex.value + 1) % props.items.length
}

function selectIndex(idx: number) {
  zoomed.value = false
  currentIndex.value = clampIndex(idx)
}

function toggleZoom() {
  zoomed.value = !zoomed.value
}

function onKeydown(event: KeyboardEvent) {
  if (!props.open) return
  if (event.key === 'Escape') {
    event.preventDefault()
    emit('close')
  } else if (event.key === 'ArrowLeft') {
    event.preventDefault()
    goPrev()
  } else if (event.key === 'ArrowRight') {
    event.preventDefault()
    goNext()
  }
}

watch(
  () => [props.open, props.initialIndex] as const,
  ([isOpen, nextIdx]) => {
    if (isOpen) {
      currentIndex.value = clampIndex(nextIdx)
      zoomed.value = false
      imageError.value = false
      retryNonce.value = 0
      failedThumbs.value = {}
    }
  },
  { immediate: true },
)

watch(currentIndex, () => {
  imageError.value = false
  retryNonce.value = 0
})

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
        v-if="open && activeItem"
        class="fixed inset-0 z-50 flex flex-col items-center justify-between bg-black/90 p-4 backdrop-blur-sm"
        role="dialog"
        aria-modal="true"
        aria-label="Visualizador de mídia"
        @click="emit('close')"
      >
        <div
          class="flex w-full max-w-6xl items-center justify-between gap-3"
          @click.stop
        >
          <span
            v-if="hasMultiple"
            class="rounded-lg border border-white/15 bg-black/60 px-2.5 py-1 text-xs font-medium text-white/90 tabular-nums"
          >
            {{ currentIndex + 1 }} / {{ items.length }}
          </span>
          <span v-else />

          <div class="flex items-center gap-2">
            <button
              type="button"
              class="focus-brand inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 bg-black/60 text-white/90 transition-colors hover:bg-white/15 hover:text-white"
              :aria-label="zoomed ? 'Reduzir zoom' : 'Ampliar imagem'"
              :title="zoomed ? 'Reduzir zoom (1x)' : 'Ampliar (1.75x)'"
              @click="toggleZoom"
            >
              <ZoomOut v-if="zoomed" class="h-4 w-4" />
              <ZoomIn v-else class="h-4 w-4" />
            </button>
            <a
              :href="resolveMediaUrl(activeItem.src)"
              download
              class="focus-brand inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 bg-black/60 text-white/90 transition-colors hover:bg-white/15 hover:text-white"
              aria-label="Baixar imagem"
              title="Baixar imagem"
            >
              <Download class="h-4 w-4" />
            </a>
            <button
              type="button"
              class="focus-brand inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 bg-black/60 text-white/90 transition-colors hover:bg-white/15 hover:text-white"
              aria-label="Fechar"
              title="Fechar (Esc)"
              @click="emit('close')"
            >
              <X class="h-4 w-4" />
            </button>
          </div>
        </div>

        <div
          class="relative flex min-h-0 w-full max-w-6xl flex-1 items-center justify-center overflow-auto py-3"
          @click.stop="emit('close')"
        >
          <button
            v-if="hasMultiple"
            type="button"
            class="focus-brand absolute left-2 z-10 flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-black/65 text-white/90 shadow-lg backdrop-blur-sm transition hover:bg-white/20 hover:text-white"
            aria-label="Imagem anterior"
            @click.stop="goPrev"
          >
            <ChevronLeft class="h-5 w-5" />
          </button>

          <div
            v-if="imageError"
            class="flex flex-col items-center justify-center gap-3 rounded-xl border border-white/15 bg-black/70 px-8 py-10 text-center text-white"
            @click.stop
          >
            <div class="flex h-12 w-12 items-center justify-center rounded-full bg-white/10 text-white/80">
              <ImageOff class="h-6 w-6" />
            </div>
            <p class="text-sm font-medium">Não foi possível carregar a imagem</p>
            <button
              type="button"
              class="focus-brand inline-flex items-center gap-1.5 rounded-lg border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-white/20"
              @click="retryImage"
            >
              <RefreshCw class="h-3.5 w-3.5" />
              Tentar novamente
            </button>
          </div>

          <img
            v-else
            :key="activeSrc"
            :src="activeSrc"
            :alt="activeItem.alt || 'Imagem ampliada'"
            class="lightbox-img max-h-full max-w-full rounded-lg object-contain shadow-2xl select-none"
            :class="zoomed ? 'cursor-zoom-out scale-[1.75]' : 'cursor-zoom-in scale-100'"
            @click.stop="toggleZoom"
            @error="imageError = true"
          />

          <button
            v-if="hasMultiple"
            type="button"
            class="focus-brand absolute right-2 z-10 flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-black/65 text-white/90 shadow-lg backdrop-blur-sm transition hover:bg-white/20 hover:text-white"
            aria-label="Próxima imagem"
            @click.stop="goNext"
          >
            <ChevronRight class="h-5 w-5" />
          </button>
        </div>

        <div
          v-if="hasMultiple"
          class="flex max-w-full items-center gap-2 overflow-x-auto rounded-xl border border-white/10 bg-black/60 p-1.5 backdrop-blur-sm"
          @click.stop
        >
          <button
            v-for="(item, idx) in items"
            :key="item.src + idx"
            type="button"
            class="focus-brand relative h-11 w-11 shrink-0 overflow-hidden rounded-lg border-2 transition-all duration-150"
            :class="
              idx === currentIndex
                ? 'border-brand opacity-100 scale-105'
                : 'border-transparent opacity-55 hover:opacity-85'
            "
            :aria-label="`Ir para imagem ${idx + 1}`"
            @click="selectIndex(idx)"
          >
            <div
              v-if="failedThumbs[idx]"
              class="flex h-full w-full items-center justify-center bg-white/10 text-white/60"
            >
              <ImageOff class="h-4 w-4" />
            </div>
            <img
              v-else
              :src="resolveMediaUrl(item.src)"
              :alt="item.alt || `Miniatura ${idx + 1}`"
              class="h-full w-full object-cover"
              @error="failedThumbs = { ...failedThumbs, [idx]: true }"
            />
          </button>
        </div>
        <div v-else class="h-2" />
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.lightbox-enter-active,
.lightbox-leave-active {
  transition: opacity 200ms cubic-bezier(0.23, 1, 0.32, 1);
}

.lightbox-enter-from,
.lightbox-leave-to {
  opacity: 0;
}

.lightbox-enter-active .lightbox-img,
.lightbox-leave-active .lightbox-img {
  transition: transform 200ms cubic-bezier(0.23, 1, 0.32, 1);
}

.lightbox-enter-from .lightbox-img,
.lightbox-leave-to .lightbox-img {
  transform: scale(0.96);
}

.lightbox-img {
  transition: transform 220ms cubic-bezier(0.23, 1, 0.32, 1);
}

@media (prefers-reduced-motion: reduce) {
  .lightbox-enter-active,
  .lightbox-leave-active,
  .lightbox-enter-active .lightbox-img,
  .lightbox-leave-active .lightbox-img,
  .lightbox-img {
    transition: none;
  }
}
</style>
