<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { ArrowUp, Film, Loader2, Mic, Paperclip, X } from '@lucide/vue'
import Avatar from '@/shared/components/ui/Avatar.vue'
import AudioMessagePlayer from '@/features/chat/components/AudioMessagePlayer.vue'
import AudioRecordingBar from '@/features/chat/components/AudioRecordingBar.vue'
import LinkPreviewCard from '@/features/chat/components/LinkPreviewCard.vue'
import MessageAttachments from '@/features/chat/components/MessageAttachments.vue'
import { extractFirstUrl } from '@/features/chat/services/link-preview.api'
import {
  CHAT_MEDIA_ACCEPT,
  uploadChatMedia,
  validateMediaFile,
  type MediaAttachmentPayload,
} from '@/features/chat/services/media-upload'
import { tokenizeMessageContent } from '@/features/chat/utils/message-tokenizer'
import {
  isVoiceRecordingSupported,
  useVoiceRecorder,
} from '@/features/chat/services/voice-recorder'
import { useCallStore } from '@/features/calls/state/useCallStore'
import { vTooltip } from '@/shared/components/ui/tooltip'
import { userColor } from '@/shared/utils/user-color'

const call = useCallStore()
const draft = ref('')
const field = ref<HTMLTextAreaElement | null>(null)
const list = ref<HTMLElement | null>(null)
const mediaInput = ref<HTMLInputElement | null>(null)
const mediaError = ref('')
const pendingMedia = ref<{
  kind: 'IMAGE' | 'VIDEO'
  name: string
  previewUrl: string
  progress: number
  uploading: boolean
  uploaded: MediaAttachmentPayload | null
  controller: AbortController
} | null>(null)
const messages = computed(() => call.callChat)
const recorderSupported = isVoiceRecordingSupported()

function clearPendingMedia() {
  if (!pendingMedia.value) return
  pendingMedia.value.controller.abort()
  if (pendingMedia.value.previewUrl && typeof URL !== 'undefined') {
    URL.revokeObjectURL(pendingMedia.value.previewUrl)
  }
  pendingMedia.value = null
}

function openMediaPicker() {
  if (!call.isActive || recording.value || uploading.value) return
  mediaInput.value?.click()
}

async function handleMediaFile(file: File | null | undefined) {
  if (!file || !call.isActive) return
  mediaError.value = ''
  let kind: 'IMAGE' | 'VIDEO'
  try {
    kind = validateMediaFile(file)
  } catch (err) {
    mediaError.value = err instanceof Error ? err.message : 'Arquivo inválido.'
    return
  }

  clearPendingMedia()
  const controller = new AbortController()
  const previewUrl = typeof URL !== 'undefined' ? URL.createObjectURL(file) : ''
  pendingMedia.value = {
    kind,
    name: file.name,
    previewUrl,
    progress: 0,
    uploading: true,
    uploaded: null,
    controller,
  }

  try {
    const uploaded = await uploadChatMedia(file, {
      signal: controller.signal,
      onProgress: (pct) => {
        if (pendingMedia.value && pendingMedia.value.controller === controller) {
          pendingMedia.value.progress = pct
        }
      },
    })
    if (controller.signal.aborted || !pendingMedia.value) return
    pendingMedia.value.uploaded = uploaded
    pendingMedia.value.uploading = false
    pendingMedia.value.progress = 100
  } catch (err) {
    if (controller.signal.aborted) return
    clearPendingMedia()
    mediaError.value = err instanceof Error ? err.message : 'Falha ao enviar mídia.'
  }
}

function onMediaChange(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  void handleMediaFile(file)
}

onBeforeUnmount(() => {
  clearPendingMedia()
})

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

function timeOf(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
}

function initials(name: string): string {
  return (name.trim().slice(0, 2) || '?').toUpperCase()
}

function resize() {
  const element = field.value
  if (!element) return
  element.style.height = 'auto'
  element.style.height = `${Math.min(element.scrollHeight, 96)}px`
}

function submit() {
  if (!call.isActive || pendingMedia.value?.uploading) return
  const text = draft.value.trim()
  if (pendingMedia.value?.uploaded) {
    if (!call.sendCallMedia([pendingMedia.value.uploaded], text)) return
    clearPendingMedia()
    draft.value = ''
    void nextTick(resize)
    return
  }
  if (!text) return
  if (!call.sendCallChat(text)) return
  draft.value = ''
  void nextTick(resize)
}

function onKeydown(event: KeyboardEvent) {
  if (event.key !== 'Enter' || event.shiftKey || event.isComposing) return
  event.preventDefault()
  submit()
}

async function startRecording() {
  if (!call.isActive) return
  await startRecorder()
}

function cancelRecording() {
  cancelRecorder()
}

async function finishRecording() {
  const audio = await stopAndUpload()
  if (!audio) return
  call.sendCallAudio(audio)
}

watch(
  () => messages.value.length,
  async () => {
    await nextTick()
    if (list.value) list.value.scrollTop = list.value.scrollHeight
  },
)
</script>

<template>
  <aside class="flex min-h-0 flex-col bg-neutral-950/60" aria-label="Chat da chamada">
    <div class="flex shrink-0 items-center justify-between border-b border-white/10 px-3 py-2">
      <p class="text-[11px] font-bold tracking-wide text-neutral-400 uppercase">Chat da chamada</p>
      <span class="text-[11px] text-neutral-500">
        {{ messages.length }} {{ messages.length === 1 ? 'mensagem' : 'mensagens' }} · só quem está
        na call
      </span>
    </div>

    <div ref="list" class="min-h-0 flex-1 space-y-2 overflow-y-auto px-3 py-2 scrollbar-thin">
      <p v-if="!messages.length" class="py-6 text-center text-xs text-neutral-500">
        Nenhuma mensagem ainda. Converse só com quem está na chamada.
      </p>
      <div v-for="message in messages" :key="message.id" class="flex gap-2">
        <Avatar
          :fallback="initials(message.displayName || message.username || '?')"
          class="mt-0.5 h-6 w-6 shrink-0 text-[9px]"
        />
        <div class="min-w-0 flex-1">
          <div class="flex items-center gap-1.5">
            <span
              class="truncate text-[12px] font-semibold"
              :style="{ color: userColor(message.userId || message.displayName, message.color) }"
            >
              {{ message.displayName || message.username || 'Participante' }}
            </span>
            <span class="shrink-0 text-[10px] text-neutral-500">{{ timeOf(message.createdAt) }}</span>
            <Loader2 v-if="message.pending" class="h-3 w-3 shrink-0 animate-spin text-neutral-400" />
          </div>
          <p
            v-if="message.content"
            class="text-[13px] leading-snug break-words whitespace-pre-wrap text-neutral-100"
          >
            <template
              v-for="(tokens, lineIndex) in tokenizeMessageContent(message.content.split('\n'))"
              :key="lineIndex"
            >
              <br v-if="lineIndex > 0" />
              <template v-for="(token, tokenIndex) in tokens" :key="tokenIndex">
                <a
                  v-if="token.type === 'link'"
                  :href="token.href"
                  target="_blank"
                  rel="noopener noreferrer nofollow"
                  class="break-all text-emerald-300 underline decoration-emerald-400/50 underline-offset-2 transition hover:text-emerald-200"
                >
                  {{ token.text }}
                </a>
                <template v-else>{{ token.text }}</template>
              </template>
            </template>
          </p>
          <MessageAttachments
            v-if="message.attachments?.length"
            :attachments="message.attachments"
            compact
            dark
          />
          <LinkPreviewCard
            v-if="
              !message.audioUrl &&
              !message.attachments?.length &&
              message.kind !== 'AUDIO' &&
              extractFirstUrl(message.content)
            "
            :url="extractFirstUrl(message.content)!"
            compact
            dark
          />
          <AudioMessagePlayer
            v-if="message.audioUrl"
            :src="message.audioUrl"
            :duration-ms="message.audioDurationMs"
            dark
            class="mt-1.5"
          />
          <p v-if="message.failed" class="text-[10px] text-red-400">Não foi enviada</p>
        </div>
      </div>
    </div>

    <p v-if="call.chatError || recorderError || mediaError" class="px-3 pb-1 text-[11px] text-red-400">
      {{ call.chatError || recorderError || mediaError }}
    </p>

    <div
      v-if="pendingMedia"
      class="flex items-center gap-2 border-t border-white/10 bg-white/[0.03] px-2.5 py-1.5"
    >
      <div class="relative h-9 w-9 shrink-0 overflow-hidden rounded bg-white/10">
        <img
          v-if="pendingMedia.kind === 'IMAGE' && pendingMedia.previewUrl"
          :src="pendingMedia.previewUrl"
          :alt="pendingMedia.name"
          class="h-full w-full object-cover"
        />
        <div v-else class="flex h-full w-full items-center justify-center text-neutral-300">
          <Film class="h-4 w-4" />
        </div>
        <div
          v-if="pendingMedia.uploading"
          class="absolute inset-0 flex items-center justify-center bg-black/65 text-[9px] font-bold text-white"
        >
          {{ pendingMedia.progress }}%
        </div>
      </div>
      <span class="min-w-0 flex-1 truncate text-[11px] text-neutral-200">
        {{ pendingMedia.name }}
      </span>
      <button
        type="button"
        class="focus-brand flex h-6 w-6 shrink-0 items-center justify-center rounded text-neutral-400 hover:bg-white/10 hover:text-white"
        aria-label="Remover anexo"
        @click="clearPendingMedia"
      >
        <X class="h-3.5 w-3.5" />
      </button>
    </div>

    <div v-if="recording || uploading" class="shrink-0 border-t border-white/10 px-2 py-2">
      <AudioRecordingBar
        :elapsed-ms="elapsedMs"
        :levels="levels"
        :paused="paused"
        :uploading="uploading"
        dark
        @cancel="cancelRecording"
        @toggle-pause="togglePause"
        @send="finishRecording"
      />
    </div>

    <form
      v-else
      class="flex shrink-0 items-end gap-1.5 border-t border-white/10 px-2 py-2"
      @submit.prevent="submit"
    >
      <input
        ref="mediaInput"
        type="file"
        :accept="CHAT_MEDIA_ACCEPT"
        class="sr-only"
        @change="onMediaChange"
      />
      <button
        type="button"
        :disabled="!call.isActive"
        v-tooltip="'Anexar foto ou vídeo'"
        class="focus-brand flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-neutral-300 transition hover:bg-white/10 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
        aria-label="Anexar foto ou vídeo na chamada"
        @click="openMediaPicker"
      >
        <Paperclip class="h-4 w-4" />
      </button>
      <button
        v-if="recorderSupported"
        type="button"
        :disabled="!call.isActive || Boolean(pendingMedia)"
        v-tooltip="'Gravar mensagem de áudio'"
        class="focus-brand flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-neutral-300 transition hover:bg-white/10 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
        aria-label="Gravar mensagem de áudio na chamada"
        @click="startRecording"
      >
        <Mic class="h-4 w-4" />
      </button>
      <textarea
        ref="field"
        v-model="draft"
        rows="1"
        maxlength="2000"
        :disabled="!call.isActive"
        :placeholder="pendingMedia ? 'Legenda opcional' : 'Mensagem para a chamada'"
        aria-label="Mensagem para a chamada"
        class="max-h-24 min-h-8 flex-1 resize-none rounded-lg border border-white/10 bg-white/5 px-2 py-1.5 text-[13px] text-white placeholder:text-neutral-500 focus:border-emerald-400/50 focus:outline-none disabled:opacity-50"
        @input="resize"
        @keydown="onKeydown"
      />
      <button
        type="submit"
        class="focus-brand flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-500 text-neutral-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:bg-white/10 disabled:text-neutral-500"
        :disabled="(!draft.trim() && !pendingMedia?.uploaded) || Boolean(pendingMedia?.uploading) || !call.isActive"
        aria-label="Enviar mensagem na chamada"
      >
        <ArrowUp class="h-4 w-4" />
      </button>
    </form>
  </aside>
</template>
