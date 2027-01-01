<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { ExternalLink, Globe } from '@lucide/vue'
import { fetchLinkPreview, type LinkPreview } from '@/features/chat/services/link-preview.api'

const props = withDefaults(
  defineProps<{
    url: string
    compact?: boolean
    dark?: boolean
  }>(),
  { compact: false, dark: false },
)

const loading = ref(true)
const preview = ref<LinkPreview | null>(null)
const imageFailed = ref(false)
const faviconFailed = ref(false)

let requestId = 0

watch(
  () => props.url,
  async (nextUrl) => {
    const id = ++requestId
    imageFailed.value = false
    faviconFailed.value = false
    if (!nextUrl) {
      preview.value = null
      loading.value = false
      return
    }
    loading.value = true
    const result = await fetchLinkPreview(nextUrl)
    if (id !== requestId) return
    preview.value = result
    loading.value = false
  },
  { immediate: true },
)

const hasContent = computed(() =>
  Boolean(preview.value && (preview.value.title || preview.value.description || preview.value.image)),
)
const showImage = computed(() => Boolean(preview.value?.image) && !imageFailed.value)
</script>

<template>
  <div
    v-if="loading"
    class="mt-1.5 flex animate-pulse items-center gap-2 rounded-lg border p-2"
    :class="dark ? 'border-white/10 bg-white/5' : 'border-border bg-muted/50'"
    aria-hidden="true"
  >
    <div
      class="h-10 w-10 shrink-0 rounded-md"
      :class="dark ? 'bg-white/10' : 'bg-muted'"
    />
    <div class="min-w-0 flex-1 space-y-1.5">
      <div class="h-2.5 w-24 rounded" :class="dark ? 'bg-white/10' : 'bg-muted'" />
      <div class="h-2.5 w-4/5 rounded" :class="dark ? 'bg-white/10' : 'bg-muted'" />
    </div>
  </div>

  <a
    v-else-if="preview && hasContent"
    :href="preview.url"
    target="_blank"
    rel="noopener noreferrer nofollow"
    :aria-label="`Abrir link: ${preview.title || preview.domain}`"
    class="focus-brand group mt-1.5 block overflow-hidden rounded-xl border transition"
    :class="
      dark
        ? 'border-white/10 bg-white/[0.04] hover:border-emerald-400/40 hover:bg-white/[0.07]'
        : 'border-border bg-card hover:border-brand/40 hover:bg-accent/40'
    "
  >
    <div
      v-if="showImage"
      class="relative w-full overflow-hidden"
      :class="[compact ? 'h-28' : 'h-36', dark ? 'bg-black/30' : 'bg-muted']"
    >
      <img
        :src="preview.image!"
        :alt="preview.title || preview.domain"
        loading="lazy"
        referrerpolicy="no-referrer"
        class="h-full w-full object-cover transition duration-200 group-hover:scale-[1.02]"
        @error="imageFailed = true"
      />
    </div>
    <div class="space-y-1 px-2.5 py-2">
      <div
        class="flex items-center gap-1.5 text-[10px] font-medium"
        :class="dark ? 'text-neutral-400' : 'text-muted-foreground'"
      >
        <img
          v-if="preview.favicon && !faviconFailed"
          :src="preview.favicon"
          alt=""
          loading="lazy"
          referrerpolicy="no-referrer"
          class="h-3.5 w-3.5 shrink-0 rounded-sm object-contain"
          @error="faviconFailed = true"
        />
        <Globe
          v-else
          class="h-3 w-3 shrink-0"
          :class="dark ? 'text-neutral-500' : 'text-muted-foreground'"
        />
        <span class="truncate">{{ preview.siteName || preview.domain }}</span>
        <ExternalLink class="ml-auto h-3 w-3 shrink-0 opacity-60 transition group-hover:opacity-100" />
      </div>
      <p
        v-if="preview.title"
        class="line-clamp-2 text-xs font-semibold leading-snug"
        :class="dark ? 'text-neutral-100' : 'text-foreground'"
      >
        {{ preview.title }}
      </p>
      <p
        v-if="preview.description"
        class="line-clamp-2 text-[11px] leading-snug"
        :class="dark ? 'text-neutral-400' : 'text-muted-foreground'"
      >
        {{ preview.description }}
      </p>
    </div>
  </a>
</template>
