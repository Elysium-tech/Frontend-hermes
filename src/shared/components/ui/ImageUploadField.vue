<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { Loader2, Trash2, Upload } from '@lucide/vue'
import Button from '@/shared/components/ui/Button.vue'
import {
  IMAGE_FILE_ACCEPT,
  uploadImage,
} from '@/features/chat/services/media-upload'
import { resolveMediaUrl } from '@/features/chat/services/audio-media'

const props = withDefaults(
  defineProps<{
    modelValue: string
    label?: string
    fallbackText?: string
    hint?: string
    error?: string
    inputId?: string
    previewAlt?: string
  }>(),
  {
    label: 'Imagem',
    fallbackText: 'H',
    hint: 'PNG, JPG, GIF ou WebP até 10 MB. Arraste ou clique para enviar.',
    error: '',
    inputId: 'image-upload-field',
    previewAlt: 'Prévia da imagem',
  },
)

const emit = defineEmits<{
  (e: 'update:modelValue', value: string): void
}>()

const fileInputRef = ref<HTMLInputElement | null>(null)
const uploading = ref(false)
const progress = ref(0)
const dragActive = ref(false)
const localError = ref('')
const imageFailed = ref(false)
let abortController: AbortController | null = null

const resolvedPreviewUrl = computed(() =>
  props.modelValue ? resolveMediaUrl(props.modelValue) : '',
)
const showImage = computed(() => Boolean(resolvedPreviewUrl.value) && !imageFailed.value)
const displayError = computed(() => props.error || localError.value)
const initials = computed(() => (props.fallbackText.trim() || 'H').slice(0, 2).toUpperCase())

watch(
  () => props.modelValue,
  () => {
    imageFailed.value = false
  },
)

onBeforeUnmount(() => {
  abortController?.abort()
  abortController = null
})

function openPicker() {
  if (uploading.value) return
  fileInputRef.value?.click()
}

async function handleFile(file: File | null | undefined) {
  if (!file) return
  abortController?.abort()
  const controller = new AbortController()
  abortController = controller
  localError.value = ''
  uploading.value = true
  progress.value = 0

  try {
    const uploaded = await uploadImage(file, {
      signal: controller.signal,
      onProgress: (pct) => {
        progress.value = pct
      },
    })
    if (controller.signal.aborted) return
    imageFailed.value = false
    emit('update:modelValue', uploaded.url)
  } catch (err) {
    if (controller.signal.aborted) return
    localError.value =
      err instanceof Error ? err.message : 'Não foi possível enviar a imagem.'
  } finally {
    if (abortController === controller) {
      abortController = null
      uploading.value = false
      progress.value = 0
    }
  }
}

function onInputChange(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  void handleFile(file)
}

function onDrop(event: DragEvent) {
  dragActive.value = false
  if (uploading.value) return
  const file = event.dataTransfer?.files?.[0]
  void handleFile(file)
}

function removeImage() {
  abortController?.abort()
  abortController = null
  uploading.value = false
  progress.value = 0
  localError.value = ''
  imageFailed.value = false
  emit('update:modelValue', '')
}
</script>

<template>
  <div class="space-y-2">
    <label :for="inputId" class="text-foreground block text-xs font-semibold">
      {{ label }}
    </label>

    <div
      class="upload-dropzone border-border bg-muted/30 flex items-center gap-3 rounded-xl border border-dashed p-3"
      :class="[
        dragActive && 'border-brand bg-brand-soft/40 scale-[1.01]',
        displayError && 'border-destructive/60',
      ]"
      @dragover.prevent="dragActive = true"
      @dragleave.prevent="dragActive = false"
      @drop.prevent="onDrop"
    >
      <div
        class="bg-muted border-border relative flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-full border text-sm font-bold text-muted-foreground"
      >
        <Transition name="upload-preview" mode="out-in">
          <img
            v-if="showImage"
            :key="resolvedPreviewUrl"
            :src="resolvedPreviewUrl"
            :alt="previewAlt"
            class="h-full w-full object-cover"
            @error="imageFailed = true"
          />
          <span v-else key="fallback">{{ initials }}</span>
        </Transition>

        <div
          v-if="uploading"
          class="absolute inset-0 flex flex-col items-center justify-center bg-black/60 text-[10px] font-bold text-white tabular-nums"
        >
          <Loader2 class="h-4 w-4 animate-spin" />
          <span v-if="progress > 0">{{ progress }}%</span>
        </div>
      </div>

      <div class="flex min-w-0 flex-1 flex-wrap items-center gap-2">
        <input
          :id="inputId"
          ref="fileInputRef"
          type="file"
          :accept="IMAGE_FILE_ACCEPT"
          class="sr-only"
          @change="onInputChange"
        />
        <Button
          type="button"
          variant="outline"
          size="sm"
          class="upload-action"
          :disabled="uploading"
          @click="openPicker"
        >
          <Upload class="h-4 w-4" />
          {{ uploading ? 'Enviando...' : modelValue ? 'Trocar imagem' : 'Escolher imagem' }}
        </Button>

        <Button
          v-if="modelValue || uploading"
          type="button"
          variant="ghost"
          size="sm"
          class="upload-action text-muted-foreground hover:text-destructive"
          :aria-label="uploading ? 'Cancelar envio' : 'Remover imagem'"
          @click="removeImage"
        >
          <Trash2 class="h-4 w-4" />
          {{ uploading ? 'Cancelar' : 'Remover' }}
        </Button>
      </div>
    </div>

    <p v-if="displayError" class="text-destructive text-xs" role="alert">
      {{ displayError }}
    </p>
    <p v-else class="text-muted-foreground text-[11px]">
      {{ hint }}
    </p>
  </div>
</template>

<style scoped>
.upload-dropzone {
  transition:
    border-color 180ms cubic-bezier(0.23, 1, 0.32, 1),
    background-color 180ms cubic-bezier(0.23, 1, 0.32, 1),
    transform 180ms cubic-bezier(0.23, 1, 0.32, 1);
}

.upload-action {
  transition:
    transform 150ms cubic-bezier(0.23, 1, 0.32, 1),
    background-color 150ms ease,
    color 150ms ease;
}

.upload-action:active {
  transform: scale(0.97);
}

.upload-preview-enter-active,
.upload-preview-leave-active {
  transition:
    opacity 180ms cubic-bezier(0.23, 1, 0.32, 1),
    transform 180ms cubic-bezier(0.23, 1, 0.32, 1);
}

.upload-preview-enter-from,
.upload-preview-leave-to {
  opacity: 0;
  transform: scale(0.95);
}

@media (prefers-reduced-motion: reduce) {
  .upload-dropzone,
  .upload-action,
  .upload-preview-enter-active,
  .upload-preview-leave-active {
    transition-duration: 120ms;
  }

  .upload-action:active,
  .upload-preview-enter-from,
  .upload-preview-leave-to {
    transform: none;
  }
}
</style>
