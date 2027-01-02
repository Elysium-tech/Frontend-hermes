<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref } from 'vue'
import { ArrowUp, Film, Loader2, Mic, Paperclip, X } from '@lucide/vue'
import { ChatInputSchema, type TypingUser } from '@/features/chat/types/message.schema'
import AudioRecordingBar from '@/features/chat/components/AudioRecordingBar.vue'
import {
  isVoiceRecordingSupported,
  useVoiceRecorder,
} from '@/features/chat/services/voice-recorder'
import {
  CHAT_MEDIA_ACCEPT,
  formatFileSize,
  uploadChatMedia,
  validateMediaFile,
  type MediaAttachmentPayload,
} from '@/features/chat/services/media-upload'
import { userColor } from '@/shared/utils/user-color'
import Avatar from '@/shared/components/ui/Avatar.vue'
import { vTooltip } from '@/shared/components/ui/tooltip'
import type { AudioAttachment } from '@/shared/types/audio'

const props = defineProps<{
  channelName: string
  disabled?: boolean
  sending?: boolean
  replyTo?: {
    messageId: string
    author: string
    excerpt: string
    avatar?: string
    color?: string | null
  } | null
  typingUsers?: TypingUser[]
}>()

const emit = defineEmits<{
  (e: 'send', content: string): void
  (
    e: 'send-audio',
    payload: {
      audio: AudioAttachment
      caption: string
      attachments: MediaAttachmentPayload[]
    },
  ): void
  (e: 'send-media', payload: { attachments: MediaAttachmentPayload[]; caption: string }): void
  (e: 'typing'): void
  (e: 'cancel-reply'): void
}>()

interface PendingMediaItem {
  localId: string
  kind: 'IMAGE' | 'VIDEO'
  name: string
  size: number
  previewUrl: string
  progress: number
  uploading: boolean
  uploaded: MediaAttachmentPayload | null
  error: string
  controller: AbortController
}

const draft = ref('')
const error = ref('')
const field = ref<HTMLTextAreaElement | null>(null)
const mediaInput = ref<HTMLInputElement | null>(null)
const pendingMedia = ref<PendingMediaItem[]>([])
const dragOver = ref(false)
let lastTyping = 0

const {
  recording,
  paused,
  uploading,
  elapsedMs,
  levels,
  error: recorderError,
  start: startRecorder,
  cancel: cancelRecorder,
  togglePause,
  stopAndUpload,
} = useVoiceRecorder()
const recorderSupported = isVoiceRecordingSupported()
const canRecord = computed(
  () =>
    recorderSupported &&
    !props.disabled &&
    !props.sending &&
    !anyMediaUploading.value,
)

const anyMediaUploading = computed(() => pendingMedia.value.some((item) => item.uploading))
const readyMedia = computed(() =>
  pendingMedia.value
    .map((item) => item.uploaded)
    .filter((item): item is MediaAttachmentPayload => Boolean(item)),
)

async function startRecording() {
  if (!canRecord.value) return
  error.value = ''
  await startRecorder()
}

function cancelRecording() {
  cancelRecorder()
  error.value = ''
}

async function finishRecording() {
  const audio = await stopAndUpload()
  if (!audio) {
    error.value = recorderError.value || 'Não foi possível enviar o áudio.'
    return
  }
  error.value = ''
  const attachments = [...readyMedia.value]
  const caption = draft.value.trim()
  clearAllMedia()
  draft.value = ''
  emit('send-audio', { audio, caption, attachments })
  emit('cancel-reply')
  void nextTick(resize)
}

function openMediaPicker() {
  if (props.disabled || props.sending || recording.value || uploading.value) return
  mediaInput.value?.click()
}

function revokePreview(item: PendingMediaItem) {
  if (item.previewUrl && typeof URL !== 'undefined') {
    URL.revokeObjectURL(item.previewUrl)
  }
}

function removeMediaItem(localId: string) {
  const idx = pendingMedia.value.findIndex((item) => item.localId === localId)
  if (idx < 0) return
  const item = pendingMedia.value[idx]
  item.controller.abort()
  revokePreview(item)
  pendingMedia.value.splice(idx, 1)
}

function clearAllMedia() {
  for (const item of pendingMedia.value) {
    item.controller.abort()
    revokePreview(item)
  }
  pendingMedia.value = []
}

async function queueMediaFiles(files: FileList | File[] | null | undefined) {
  if (!files || props.disabled || recording.value || uploading.value) return
  const list = Array.from(files)
  if (!list.length) return
  error.value = ''

  for (const file of list) {
    if (pendingMedia.value.length >= 4) {
      error.value = 'Você pode anexar no máximo 4 arquivos por mensagem.'
      break
    }

    let kind: 'IMAGE' | 'VIDEO'
    try {
      kind = validateMediaFile(file)
    } catch (err) {
      error.value = err instanceof Error ? err.message : 'Arquivo inválido.'
      continue
    }

    const controller = new AbortController()
    const localId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
    const previewUrl =
      typeof URL !== 'undefined' ? URL.createObjectURL(file) : ''

    const entry: PendingMediaItem = {
      localId,
      kind,
      name: file.name,
      size: file.size,
      previewUrl,
      progress: 0,
      uploading: true,
      uploaded: null,
      error: '',
      controller,
    }
    pendingMedia.value.push(entry)

    void uploadChatMedia(file, {
      signal: controller.signal,
      onProgress: (pct) => {
        const target = pendingMedia.value.find((i) => i.localId === localId)
        if (target) target.progress = pct
      },
    })
      .then((uploaded) => {
        const target = pendingMedia.value.find((i) => i.localId === localId)
        if (!target || controller.signal.aborted) return
        target.uploaded = uploaded
        target.uploading = false
        target.progress = 100
      })
      .catch((err) => {
        if (controller.signal.aborted) return
        const target = pendingMedia.value.find((i) => i.localId === localId)
        if (!target) return
        target.uploading = false
        target.error =
          err instanceof Error ? err.message : 'Falha ao enviar arquivo.'
        error.value = target.error
      })
  }
}

function onMediaInputChange(event: Event) {
  const input = event.target as HTMLInputElement
  const files = input.files
  void queueMediaFiles(files)
  input.value = ''
}

function onPaste(event: ClipboardEvent) {
  const items = event.clipboardData?.files
  if (items && items.length > 0) {
    event.preventDefault()
    void queueMediaFiles(items)
  }
}

function onDrop(event: DragEvent) {
  dragOver.value = false
  const files = event.dataTransfer?.files
  if (files && files.length > 0) {
    void queueMediaFiles(files)
  }
}

onBeforeUnmount(() => {
  clearAllMedia()
})

const typingUsers = computed(() => props.typingUsers ?? [])

const canSend = computed(() => {
  if (props.disabled || props.sending || anyMediaUploading.value) return false
  if (readyMedia.value.length > 0) return true
  return Boolean(draft.value.trim())
})

function resize() {
  const element = field.value
  if (!element) return
  element.style.height = 'auto'
  element.style.height = `${Math.min(element.scrollHeight, 160)}px`
}

function onInput() {
  resize()
  if (recorderError.value) recorderError.value = ''
  const now = Date.now()
  if (now - lastTyping > 2000) {
    lastTyping = now
    emit('typing')
  }
}

function submit() {
  if (!canSend.value) return
  const trimmed = draft.value.trim()
  if (readyMedia.value.length > 0) {
    if (trimmed.length > 2000) {
      error.value = 'Conteúdo deve ter no máximo 2000 caracteres'
      return
    }
    error.value = ''
    emit('send-media', {
      attachments: [...readyMedia.value],
      caption: trimmed,
    })
    clearAllMedia()
    draft.value = ''
    emit('cancel-reply')
    void nextTick(resize)
    return
  }

  const parsed = ChatInputSchema.safeParse({ content: trimmed })
  if (!parsed.success) {
    error.value = parsed.error.issues[0]?.message ?? 'Mensagem inválida'
    return
  }
  error.value = ''
  emit('send', parsed.data.content)
  draft.value = ''
  emit('cancel-reply')
  void nextTick(resize)
}

function onKeydown(event: KeyboardEvent) {
  if (event.key !== 'Enter' || event.shiftKey || event.isComposing) return
  event.preventDefault()
  submit()
}

function focus() {
  field.value?.focus()
}

defineExpose({ focus })
</script>

<template>
  <div
    class="shrink-0 px-3 pt-1 pb-3 sm:px-4 sm:pb-4"
    @dragover.prevent="dragOver = true"
    @dragleave.prevent="dragOver = false"
    @drop.prevent="onDrop"
  >
    <p class="text-muted-foreground h-4 px-1 text-[11px]" aria-live="polite">
      <template v-if="typingUsers.length === 1">
        <span
          class="font-semibold"
          :style="{ color: userColor(typingUsers[0].id, typingUsers[0].color) }"
        >{{ typingUsers[0].name }}</span>
        {{ ' ' }}está digitando...
      </template>
      <template v-else-if="typingUsers.length > 1">
        <template v-for="(user, index) in typingUsers.slice(0, 2)" :key="user.id">
          <span v-if="index > 0">, </span>
          <span class="font-semibold" :style="{ color: userColor(user.id, user.color) }">{{ user.name }}</span>
        </template>
        {{ ' ' }}estão digitando...
      </template>
    </p>

    <div
      v-if="replyTo"
      class="border-border bg-muted/60 flex items-center gap-2 rounded-t-lg border border-b-0 px-3 py-1.5"
    >
      <Avatar
        :src="replyTo.avatar"
        :fallback="replyTo.author.slice(0, 2).toUpperCase()"
        class="h-6 w-6 shrink-0 text-[9px]"
      />
      <div class="min-w-0 flex-1 border-l-2 border-brand pl-2">
        <p class="text-brand-text text-[11px] font-semibold">Respondendo a {{ replyTo.author }}</p>
        <p class="text-muted-foreground truncate text-[11px]">{{ replyTo.excerpt }}</p>
      </div>
      <button
        type="button"
        class="focus-brand text-muted-foreground hover:bg-accent hover:text-foreground flex h-7 w-7 shrink-0 items-center justify-center rounded-md"
        aria-label="Cancelar resposta"
        @click="emit('cancel-reply')"
      >
        <X class="h-4 w-4" />
      </button>
    </div>

    <Transition name="tray">
      <div
        v-if="pendingMedia.length"
        class="border-border bg-muted/40 flex flex-wrap gap-2 border border-b-0 px-3 py-2"
        :class="!replyTo && 'rounded-t-xl'"
      >
        <div
          v-for="item in pendingMedia"
          :key="item.localId"
          class="media-chip border-border bg-card flex items-center gap-2 rounded-lg border p-1.5"
        >
          <div class="bg-muted relative h-11 w-11 shrink-0 overflow-hidden rounded-md">
            <img
              v-if="item.kind === 'IMAGE' && item.previewUrl"
              :src="item.previewUrl"
              :alt="item.name"
              class="h-full w-full object-cover"
            />
            <video
              v-else-if="item.kind === 'VIDEO' && item.previewUrl"
              :src="item.previewUrl"
              muted
              preload="metadata"
              class="h-full w-full object-cover"
            />
            <div v-else class="flex h-full w-full items-center justify-center text-muted-foreground">
              <Film class="h-4 w-4" />
            </div>
            <div
              v-if="item.uploading"
              class="absolute inset-0 flex items-center justify-center bg-black/60 text-[10px] font-bold text-white tabular-nums"
            >
              {{ item.progress }}%
            </div>
          </div>

          <div class="min-w-0 max-w-[10.5rem] flex-1">
            <p class="truncate text-xs font-medium text-foreground">{{ item.name }}</p>
            <p
              class="text-[10px]"
              :class="item.error ? 'text-destructive' : 'text-muted-foreground'"
            >
              {{
                item.error
                  ? 'Erro no envio'
                  : item.uploading
                    ? `Enviando ${item.progress}%`
                    : formatFileSize(item.size)
              }}
            </p>
          </div>

          <button
            type="button"
            class="focus-brand text-muted-foreground hover:bg-accent hover:text-foreground flex h-6 w-6 shrink-0 items-center justify-center rounded-md"
            aria-label="Remover anexo"
            @click="removeMediaItem(item.localId)"
          >
            <X class="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </Transition>

    <AudioRecordingBar
      v-if="recording || uploading"
      :elapsed-ms="elapsedMs"
      :levels="levels"
      :paused="paused"
      :uploading="uploading"
      @cancel="cancelRecording"
      @toggle-pause="togglePause"
      @send="finishRecording"
    />

    <form
      v-else
      class="border-border bg-muted/50 focus-within:border-brand/50 focus-within:ring-brand/15 flex items-end gap-1.5 border px-2 py-1.5 transition-colors focus-within:ring-2"
      :class="[
        replyTo || pendingMedia.length ? 'rounded-b-xl rounded-t-none' : 'rounded-xl',
        dragOver && 'border-brand bg-brand-soft/30',
      ]"
      @submit.prevent="submit"
    >
      <input
        ref="mediaInput"
        type="file"
        multiple
        :accept="CHAT_MEDIA_ACCEPT"
        class="sr-only"
        @change="onMediaInputChange"
      />
      <button
        type="button"
        :disabled="disabled || sending"
        v-tooltip="'Anexar foto ou vídeo'"
        class="focus-brand text-muted-foreground hover:bg-accent hover:text-foreground mb-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg transition-colors disabled:cursor-not-allowed disabled:opacity-40"
        :aria-label="`Anexar foto ou vídeo em #${channelName}`"
        @click="openMediaPicker"
      >
        <Paperclip class="h-4 w-4" />
      </button>
      <button
        v-if="recorderSupported"
        type="button"
        :disabled="!canRecord"
        v-tooltip="'Gravar mensagem de áudio'"
        class="focus-brand text-muted-foreground hover:bg-accent hover:text-foreground mb-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg transition-colors disabled:cursor-not-allowed disabled:opacity-40"
        :aria-label="`Gravar mensagem de áudio em #${channelName}`"
        @click="startRecording"
      >
        <Mic class="h-4 w-4" />
      </button>
      <textarea
        ref="field"
        v-model="draft"
        rows="1"
        maxlength="2000"
        :disabled="disabled"
        :placeholder="pendingMedia.length ? 'Legenda opcional...' : `Conversar em #${channelName}`"
        :aria-label="`Mensagem para #${channelName}`"
        class="text-foreground placeholder:text-muted-foreground max-h-40 min-h-9 flex-1 resize-none bg-transparent px-1 py-2 text-[14px] leading-snug outline-none disabled:cursor-not-allowed disabled:opacity-50"
        @input="onInput"
        @keydown="onKeydown"
        @paste="onPaste"
      />
      <span v-if="draft.length > 1800" class="text-muted-foreground pb-2 text-[10px]">
        {{ draft.length }}/2000
      </span>
      <button
        type="submit"
        :disabled="!canSend"
        class="bg-primary text-primary-foreground hover:bg-primary/90 focus-brand mb-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg transition-colors disabled:bg-muted disabled:text-muted-foreground disabled:opacity-70"
        :aria-label="sending || anyMediaUploading ? 'Enviando mensagem' : 'Enviar mensagem'"
      >
        <Loader2 v-if="sending || anyMediaUploading" class="h-4 w-4 animate-spin" />
        <ArrowUp v-else class="h-4 w-4" />
      </button>
    </form>

    <p v-if="error || recorderError" class="text-destructive mt-1 px-1 text-xs">
      {{ error || recorderError }}
    </p>
  </div>
</template>

<style scoped>
.tray-enter-active,
.tray-leave-active {
  transition:
    opacity 180ms cubic-bezier(0.23, 1, 0.32, 1),
    transform 180ms cubic-bezier(0.23, 1, 0.32, 1);
}

.tray-enter-from,
.tray-leave-to {
  opacity: 0;
  transform: translateY(4px) scale(0.98);
}

@media (prefers-reduced-motion: reduce) {
  .tray-enter-from,
  .tray-leave-to {
    transform: none;
  }
}
</style>
