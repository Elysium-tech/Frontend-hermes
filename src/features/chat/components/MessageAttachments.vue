<script setup lang="ts">
import { ref } from 'vue'
import { Maximize2 } from '@lucide/vue'
import type { MessageAttachment } from '@/features/chat/types/message.schema'
import { resolveMediaUrl } from '@/features/chat/services/audio-media'
import MediaLightbox from '@/features/chat/components/MediaLightbox.vue'

withDefaults(
  defineProps<{
    attachments: MessageAttachment[]
    compact?: boolean
    dark?: boolean
  }>(),
  { compact: false, dark: false },
)

const lightboxSrc = ref('')
const lightboxAlt = ref('')

function openLightbox(url: string, alt: string) {
  lightboxSrc.value = resolveMediaUrl(url)
  lightboxAlt.value = alt
}

function closeLightbox() {
  lightboxSrc.value = ''
  lightboxAlt.value = ''
}
</script>

<template>
  <div
    v-if="attachments.length"
    class="mt-1.5 grid gap-2"
    :class="
      attachments.length > 1 && !compact
        ? 'max-w-xl grid-cols-1 sm:grid-cols-2'
        : compact
          ? 'max-w-xs grid-cols-1'
          : 'max-w-md grid-cols-1'
    "
  >
    <template v-for="(item, idx) in attachments" :key="item.id || `${item.url}-${idx}`">
      <button
        v-if="item.type === 'IMAGE'"
        type="button"
        class="media-image-card focus-brand group relative overflow-hidden rounded-xl border text-left"
        :class="dark ? 'border-white/10 bg-black/30' : 'border-border bg-muted/40'"
        aria-label="Ampliar imagem"
        @click.stop="openLightbox(item.url, 'Imagem enviada')"
      >
        <img
          :src="resolveMediaUrl(item.url)"
          alt="Imagem enviada"
          loading="lazy"
          class="media-image-el w-full object-cover"
          :class="compact ? 'max-h-48' : 'max-h-80'"
        />
        <span
          class="pointer-events-none absolute right-2 bottom-2 flex h-7 w-7 items-center justify-center rounded-lg bg-black/60 text-white opacity-0 transition-opacity group-hover:opacity-100"
          aria-hidden="true"
        >
          <Maximize2 class="h-3.5 w-3.5" />
        </span>
      </button>

      <div
        v-else-if="item.type === 'VIDEO'"
        class="overflow-hidden rounded-xl border"
        :class="dark ? 'border-white/10 bg-black/40' : 'border-border bg-black/90'"
      >
        <video
          :src="resolveMediaUrl(item.url)"
          controls
          preload="metadata"
          playsinline
          class="w-full"
          :class="compact ? 'max-h-48' : 'max-h-80'"
        />
      </div>
    </template>

    <MediaLightbox
      :open="Boolean(lightboxSrc)"
      :src="lightboxSrc"
      :alt="lightboxAlt"
      @close="closeLightbox"
    />
  </div>
</template>

<style scoped>
.media-image-card {
  transition:
    transform 160ms cubic-bezier(0.23, 1, 0.32, 1),
    border-color 160ms ease;
}

.media-image-card:active {
  transform: scale(0.985);
}

.media-image-el {
  transition: transform 220ms cubic-bezier(0.23, 1, 0.32, 1);
}

@media (hover: hover) and (pointer: fine) {
  .media-image-card:hover .media-image-el {
    transform: scale(1.02);
  }
}

@media (prefers-reduced-motion: reduce) {
  .media-image-card:active,
  .media-image-card:hover .media-image-el {
    transform: none;
  }
}
</style>
