<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { ChevronLeft, ChevronRight, Download, Film, ImageOff, Play, RefreshCw, X } from '@lucide/vue'
import { resolveMediaUrl } from '@/features/chat/services/audio-media'
import VideoMessagePlayer from '@/features/chat/components/VideoMessagePlayer.vue'

export interface LightboxItem {
  type: 'IMAGE' | 'VIDEO'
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
const slideDirection = ref<'next' | 'prev'>('next')
const imageError = ref(false)
const retryNonce = ref(0)
const failedThumbs = ref<Record<number, boolean>>({})

const stageEl = ref<HTMLElement | null>(null)
const slideTrackEl = ref<HTMLElement | null>(null)

let pointerId: number | null = null
let startX = 0
let startY = 0
let lastX = 0
let lastTime = 0
let velocity = 0
let dragging = false
let suppressBackdropClick = false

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

function resetTrackTransform(animate: boolean) {
  const track = slideTrackEl.value
  if (!track) return
  if (animate) {
    track.style.transition = 'transform 220ms cubic-bezier(0.23, 1, 0.32, 1)'
    track.style.transform = 'translate3d(0, 0, 0)'
  } else {
    track.style.transition = ''
    track.style.transform = ''
  }
}

function goPrev() {
  if (!hasMultiple.value) return
  slideDirection.value = 'prev'
  currentIndex.value =
    (currentIndex.value - 1 + props.items.length) % props.items.length
}

function goNext() {
  if (!hasMultiple.value) return
  slideDirection.value = 'next'
  currentIndex.value = (currentIndex.value + 1) % props.items.length
}

function selectIndex(idx: number) {
  const next = clampIndex(idx)
  slideDirection.value = next >= currentIndex.value ? 'next' : 'prev'
  currentIndex.value = next
}

function onPointerDown(event: PointerEvent) {
  if (!hasMultiple.value || pointerId !== null) return
  if (event.button !== 0 && event.pointerType === 'mouse') return
  const target = event.target as HTMLElement | null
  if (target?.closest('button, a, input')) return

  pointerId = event.pointerId
  startX = event.clientX
  startY = event.clientY
  lastX = event.clientX
  lastTime = performance.now()
  velocity = 0
  dragging = false
  stageEl.value?.setPointerCapture?.(event.pointerId)
}

function onPointerMove(event: PointerEvent) {
  if (pointerId !== event.pointerId) return
  const dx = event.clientX - startX
  const dy = event.clientY - startY

  if (!dragging) {
    if (Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy)) {
      dragging = true
    } else if (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)) {
      pointerId = null
      return
    } else {
      return
    }
  }

  const now = performance.now()
  const dt = Math.max(now - lastTime, 8)
  velocity = ((event.clientX - lastX) / dt) * 1000
  lastX = event.clientX
  lastTime = now

  const track = slideTrackEl.value
  if (track) {
    track.style.transition = 'none'
    track.style.transform = `translate3d(${dx}px, 0, 0)`
  }
}

function finishPointerGesture(event: PointerEvent, cancelled: boolean) {
  if (pointerId !== event.pointerId) return
  const wasDragging = dragging
  const dx = event.clientX - startX
  pointerId = null
  dragging = false

  if (!wasDragging) return

  suppressBackdropClick = true
  window.setTimeout(() => {
    suppressBackdropClick = false
  }, 50)

  if (cancelled) {
    resetTrackTransform(true)
    return
  }

  const rested = performance.now() - lastTime > 60
  const effectiveVelocity = rested ? 0 : velocity
  const viewportWidth = typeof window !== 'undefined' ? window.innerWidth : 360
  const threshold = Math.min(viewportWidth * 0.22, 110)

  if (dx < -threshold || (effectiveVelocity < -450 && dx < -18)) {
    resetTrackTransform(false)
    goNext()
  } else if (dx > threshold || (effectiveVelocity > 450 && dx > 18)) {
    resetTrackTransform(false)
    goPrev()
  } else {
    resetTrackTransform(true)
  }
}

function onPointerUp(event: PointerEvent) {
  finishPointerGesture(event, false)
}

function onPointerCancel(event: PointerEvent) {
  finishPointerGesture(event, true)
}

function onStageClick() {
  if (suppressBackdropClick) return
  emit('close')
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
      slideDirection.value = 'next'
      imageError.value = false
      retryNonce.value = 0
      failedThumbs.value = {}
      pointerId = null
      dragging = false
      resetTrackTransform(false)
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
        class="fixed inset-0 z-50 flex h-dvh flex-col items-center justify-between bg-black/90 p-4 backdrop-blur-sm"
        role="dialog"
        aria-modal="true"
        aria-label="Visualizador de mídia"
        @click="onStageClick"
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
            <a
              :href="resolveMediaUrl(activeItem.src)"
              download
              class="lightbox-btn focus-brand inline-flex h-10 w-10 items-center justify-center rounded-lg border border-white/15 bg-black/60 text-white/90 transition-colors hover:bg-white/15 hover:text-white active:scale-95"
              :aria-label="activeItem.type === 'VIDEO' ? 'Baixar vídeo' : 'Baixar imagem'"
              :title="activeItem.type === 'VIDEO' ? 'Baixar vídeo' : 'Baixar imagem'"
            >
              <Download class="h-4 w-4" />
            </a>
            <button
              type="button"
              class="lightbox-btn focus-brand inline-flex h-10 w-10 items-center justify-center rounded-lg border border-white/15 bg-black/60 text-white/90 transition-colors hover:bg-white/15 hover:text-white active:scale-95"
              aria-label="Fechar"
              title="Fechar (Esc)"
              @click="emit('close')"
            >
              <X class="h-4 w-4" />
            </button>
          </div>
        </div>

        <div
          ref="stageEl"
          class="relative flex min-h-0 w-full max-w-6xl flex-1 items-center justify-center overflow-hidden py-3"
          style="touch-action: pan-y"
          @click.stop="onStageClick"
          @pointerdown="onPointerDown"
          @pointermove="onPointerMove"
          @pointerup="onPointerUp"
          @pointercancel="onPointerCancel"
        >
          <button
            v-if="hasMultiple"
            type="button"
            class="lightbox-btn focus-brand absolute left-2 z-10 flex h-11 w-11 items-center justify-center rounded-full border border-white/15 bg-black/65 text-white/90 shadow-lg backdrop-blur-sm transition hover:bg-white/20 hover:text-white active:scale-95"
            aria-label="Mídia anterior"
            @click.stop="goPrev"
          >
            <ChevronLeft class="h-5 w-5" />
          </button>

          <div
            ref="slideTrackEl"
            class="slide-track flex h-full w-full items-center justify-center"
          >
            <Transition
              :name="slideDirection === 'next' ? 'slide-next' : 'slide-prev'"
              mode="out-in"
            >
              <VideoMessagePlayer
                v-if="activeItem.type === 'VIDEO'"
                :key="`video-${activeSrc}-${currentIndex}`"
                :src="activeSrc"
                lightbox
                @click.stop
              />

              <div
                v-else-if="imageError"
                :key="`error-${activeSrc}-${currentIndex}`"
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
                :key="`img-${activeSrc}-${currentIndex}`"
                :src="activeSrc"
                :alt="activeItem.alt || 'Imagem ampliada'"
                draggable="false"
                class="lightbox-img h-[min(76vh,680px)] w-[min(85vw,960px)] rounded-lg object-contain drop-shadow-2xl select-none"
                @click.stop
                @error="imageError = true"
              />
            </Transition>
          </div>

          <button
            v-if="hasMultiple"
            type="button"
            class="lightbox-btn focus-brand absolute right-2 z-10 flex h-11 w-11 items-center justify-center rounded-full border border-white/15 bg-black/65 text-white/90 shadow-lg backdrop-blur-sm transition hover:bg-white/20 hover:text-white active:scale-95"
            aria-label="Próxima mídia"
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
            class="lightbox-btn focus-brand relative h-11 w-11 shrink-0 overflow-hidden rounded-lg border-2 transition-all duration-150"
            :class="
              idx === currentIndex
                ? 'border-brand opacity-100 scale-105'
                : 'border-transparent opacity-55 hover:opacity-85'
            "
            :aria-label="`Ir para mídia ${idx + 1}`"
            @click="selectIndex(idx)"
          >
            <template v-if="item.type === 'VIDEO'">
              <div
                v-if="failedThumbs[idx]"
                class="flex h-full w-full items-center justify-center bg-white/10 text-white/60"
              >
                <Film class="h-4 w-4" />
              </div>
              <template v-else>
                <video
                  :src="resolveMediaUrl(item.src)"
                  muted
                  preload="metadata"
                  class="h-full w-full object-cover"
                  @error="failedThumbs = { ...failedThumbs, [idx]: true }"
                />
                <span
                  class="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/35 text-white"
                >
                  <Play class="h-3.5 w-3.5 fill-current drop-shadow" />
                </span>
              </template>
            </template>

            <template v-else>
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
            </template>
          </button>
        </div>
        <div v-else class="h-2" />
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.lightbox-btn {
  -webkit-tap-highlight-color: transparent;
}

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

.slide-next-enter-active,
.slide-prev-enter-active {
  transition:
    opacity 220ms cubic-bezier(0.23, 1, 0.32, 1),
    transform 220ms cubic-bezier(0.23, 1, 0.32, 1);
}

.slide-next-leave-active,
.slide-prev-leave-active {
  transition:
    opacity 150ms cubic-bezier(0.23, 1, 0.32, 1),
    transform 150ms cubic-bezier(0.23, 1, 0.32, 1);
}

.slide-next-enter-from {
  opacity: 0;
  transform: translate3d(28px, 0, 0);
}

.slide-next-leave-to {
  opacity: 0;
  transform: translate3d(-24px, 0, 0);
}

.slide-prev-enter-from {
  opacity: 0;
  transform: translate3d(-28px, 0, 0);
}

.slide-prev-leave-to {
  opacity: 0;
  transform: translate3d(24px, 0, 0);
}

@media (prefers-reduced-motion: reduce) {
  .lightbox-enter-active,
  .lightbox-leave-active,
  .lightbox-enter-active .lightbox-img,
  .lightbox-leave-active .lightbox-img,
  .slide-next-enter-active,
  .slide-next-leave-active,
  .slide-prev-enter-active,
  .slide-prev-leave-active {
    transition: none;
  }
}
</style>
