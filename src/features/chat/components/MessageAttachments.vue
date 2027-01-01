<script setup lang="ts">
import { computed, ref } from 'vue'
import { Maximize2 } from '@lucide/vue'
import type { MessageAttachment } from '@/features/chat/types/message.schema'
import MediaLightbox from '@/features/chat/components/MediaLightbox.vue'
import VideoMessagePlayer from '@/features/chat/components/VideoMessagePlayer.vue'

const props = defineProps<{
  attachments: MessageAttachment[]
}>()

const lightboxOpen = ref(false)
const lightboxIndex = ref(0)

const images = computed(() =>
  props.attachments.filter((item) => item.type === 'IMAGE'),
)
const videos = computed(() =>
  props.attachments.filter((item) => item.type === 'VIDEO'),
)
const lightboxItems = computed(() =>
  images.value.map((item) => ({ src: item.url, alt: 'Imagem enviada' })),
)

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
      <button
        v-for="(item, index) in images"
        :key="item.id"
        type="button"
        class="media-thumb border-border bg-muted/40 focus-brand group/img relative overflow-hidden rounded-xl border text-left"
        :class="
          images.length === 1
            ? 'max-h-80'
            : images.length === 3 && index === 0
              ? 'col-span-2 aspect-[16/10]'
              : 'aspect-square'
        "
        aria-label="Ampliar imagem"
        @click="openLightboxAt(index)"
      >
        <img
          :src="item.url"
          alt="Imagem enviada"
          loading="lazy"
          class="h-full w-full object-cover transition-transform duration-200"
        />
        <span
          class="pointer-events-none absolute right-2 bottom-2 flex h-7 w-7 items-center justify-center rounded-md bg-black/60 text-white opacity-0 backdrop-blur-sm transition-opacity duration-150 group-hover/img:opacity-100"
        >
          <Maximize2 class="h-3.5 w-3.5" />
        </span>
      </button>
    </div>

    <div v-if="videos.length" class="flex flex-col gap-2">
      <VideoMessagePlayer
        v-for="item in videos"
        :key="item.id"
        :src="item.url"
        :width="item.width"
        :height="item.height"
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
