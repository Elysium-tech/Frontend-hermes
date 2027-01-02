<script setup lang="ts">
import { computed, ref } from 'vue'
import { ImageOff, Maximize2, RefreshCw } from '@lucide/vue'
import type { MessageAttachment } from '@/features/chat/types/message.schema'
import MediaLightbox, { type LightboxItem } from '@/features/chat/components/MediaLightbox.vue'
import VideoMessagePlayer from '@/features/chat/components/VideoMessagePlayer.vue'
import { resolveMediaUrl } from '@/features/chat/services/audio-media'

const props = defineProps<{
  attachments: MessageAttachment[]
}>()

const lightboxOpen = ref(false)
const lightboxIndex = ref(0)
const failedImages = ref<Record<string, boolean>>({})
const retryCounts = ref<Record<string, number>>({})

const images = computed(() =>
  props.attachments.filter((item) => item.type === 'IMAGE'),
)
const videos = computed(() =>
  props.attachments.filter((item) => item.type === 'VIDEO'),
)
const lightboxItems = computed<LightboxItem[]>(() => [
  ...images.value.map((item) => ({
    type: 'IMAGE' as const,
    src: resolveMediaUrl(item.url),
    alt: 'Imagem enviada',
  })),
  ...videos.value.map((item) => ({
    type: 'VIDEO' as const,
    src: resolveMediaUrl(item.url),
    alt: 'Vídeo enviado',
  })),
])

function itemKey(item: MessageAttachment, index: number): string {
  return item.id ?? `${item.url}-${index}`
}

function imageSrc(item: MessageAttachment, index: number): string {
  const base = resolveMediaUrl(item.url)
  if (!base) return ''
  const retries = retryCounts.value[itemKey(item, index)] ?? 0
  if (retries <= 0) return base
  return `${base}${base.includes('?') ? '&' : '?'}retry=${retries}`
}

function onImageError(key: string) {
  failedImages.value = { ...failedImages.value, [key]: true }
}

function onImageLoad(key: string) {
  if (!failedImages.value[key]) return
  const next = { ...failedImages.value }
  delete next[key]
  failedImages.value = next
}

function retryImage(key: string) {
  const nextFailed = { ...failedImages.value }
  delete nextFailed[key]
  failedImages.value = nextFailed
  retryCounts.value = {
    ...retryCounts.value,
    [key]: (retryCounts.value[key] ?? 0) + 1,
  }
}

const imageGridClass = computed(() => {
  const count = images.value.length
  if (count <= 1) return 'grid-cols-1 max-w-md'
  if (count === 2) return 'grid-cols-2 max-w-lg'
  if (count === 3) return 'grid-cols-2 max-w-lg'
  return 'grid-cols-2 max-w-lg'
})

function openLightboxAt(index: number) {
  lightboxIndex.value = index
  lightboxOpen.value = true
}
</script>

<template>
  <div v-if="attachments.length" class="mt-1.5 space-y-2">
    <div v-if="images.length" class="grid gap-1.5" :class="imageGridClass">
      <template v-for="(item, index) in images" :key="itemKey(item, index)">
        <div
          v-if="failedImages[itemKey(item, index)]"
          class="border-border bg-muted/50 flex min-h-36 flex-col items-center justify-center gap-2 rounded-xl border p-4 text-center"
          :class="
            images.length === 1
              ? 'max-h-80'
              : images.length === 3 && index === 0
                ? 'col-span-2 aspect-[16/10]'
                : 'aspect-square'
          "
        >
          <div class="bg-muted text-muted-foreground flex h-9 w-9 items-center justify-center rounded-full">
            <ImageOff class="h-4 w-4" />
          </div>
          <p class="text-foreground text-xs font-medium">Imagem indisponível</p>
          <button
            type="button"
            class="focus-brand border-border bg-card text-foreground hover:bg-accent inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium transition-colors"
            @click.stop="retryImage(itemKey(item, index))"
          >
            <RefreshCw class="h-3 w-3" />
            Tentar novamente
          </button>
        </div>

        <button
          v-else
          type="button"
          class="media-thumb border-border bg-muted/40 focus-brand group/img relative overflow-hidden rounded-xl border text-left"
          :class="
            images.length === 1
              ? 'max-h-80 w-fit max-w-full'
              : images.length === 3 && index === 0
                ? 'col-span-2 aspect-[16/10]'
                : 'aspect-square'
          "
          aria-label="Ampliar imagem"
          @click="openLightboxAt(index)"
        >
          <img
            :src="imageSrc(item, index)"
            alt="Imagem enviada"
            loading="lazy"
            class="transition-transform duration-200"
            :class="
              images.length === 1
                ? 'max-h-80 w-auto max-w-full bg-black/25 object-contain'
                : 'h-full w-full object-cover'
            "
            @error="onImageError(itemKey(item, index))"
            @load="onImageLoad(itemKey(item, index))"
          />
          <span
            class="pointer-events-none absolute right-2 bottom-2 flex h-7 w-7 items-center justify-center rounded-md bg-black/60 text-white opacity-0 backdrop-blur-sm transition-opacity duration-150 group-hover/img:opacity-100"
          >
            <Maximize2 class="h-3.5 w-3.5" />
          </span>
        </button>
      </template>
    </div>

    <div v-if="videos.length" class="flex flex-col gap-2">
      <VideoMessagePlayer
        v-for="(item, videoIndex) in videos"
        :key="item.id ?? item.url + videoIndex"
        :src="item.url"
        :width="item.width"
        :height="item.height"
        expandable
        @expand="openLightboxAt(images.length + videoIndex)"
      />
    </div>

    <MediaLightbox
      :open="lightboxOpen"
      :items="lightboxItems"
      :initial-index="lightboxIndex"
      @close="lightboxOpen = false"
    />
  </div>
</template>

<style scoped>
@media (hover: hover) and (pointer: fine) {
  .media-thumb:hover img {
    transform: scale(1.02);
  }
}

@media (prefers-reduced-motion: reduce) {
  .media-thumb img {
    transition: none;
  }
}
</style>
