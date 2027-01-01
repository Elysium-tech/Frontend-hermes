<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { ArrowUp, Loader2, Mic } from '@lucide/vue'
import Avatar from '@/shared/components/ui/Avatar.vue'
import AudioMessagePlayer from '@/features/chat/components/AudioMessagePlayer.vue'
import AudioRecordingBar from '@/features/chat/components/AudioRecordingBar.vue'
import LinkPreviewCard from '@/features/chat/components/LinkPreviewCard.vue'
import { extractFirstUrl } from '@/features/chat/services/link-preview.api'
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
const messages = computed(() => call.callChat)
const recorderSupported = isVoiceRecordingSupported()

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
  const text = draft.value.trim()
  if (!text || !call.isActive) return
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
          <LinkPreviewCard
            v-if="!message.audioUrl && message.kind !== 'AUDIO' && extractFirstUrl(message.content)"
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

    <p v-if="call.chatError || recorderError" class="px-3 pb-1 text-[11px] text-red-400">
      {{ call.chatError || recorderError }}
    </p>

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
      class="flex shrink-0 items-end gap-2 border-t border-white/10 px-2 py-2"
      @submit.prevent="submit"
    >
      <button
        v-if="recorderSupported"
        type="button"
        :disabled="!call.isActive"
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
        placeholder="Mensagem para a chamada"
        aria-label="Mensagem para a chamada"
        class="max-h-24 min-h-8 flex-1 resize-none rounded-lg border border-white/10 bg-white/5 px-2 py-1.5 text-[13px] text-white placeholder:text-neutral-500 focus:border-emerald-400/50 focus:outline-none disabled:opacity-50"
        @input="resize"
        @keydown="onKeydown"
      />
      <button
        type="submit"
        class="focus-brand flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-500 text-neutral-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:bg-white/10 disabled:text-neutral-500"
        :disabled="!draft.trim() || !call.isActive"
        aria-label="Enviar mensagem na chamada"
      >
        <ArrowUp class="h-4 w-4" />
      </button>
    </form>
  </aside>
</template>
