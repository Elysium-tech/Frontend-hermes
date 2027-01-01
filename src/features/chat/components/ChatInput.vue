<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import { ArrowUp, Loader2, Mic, X } from '@lucide/vue'
import { ChatInputSchema, type TypingUser } from '@/features/chat/types/message.schema'
import AudioRecordingBar from '@/features/chat/components/AudioRecordingBar.vue'
import {
  isVoiceRecordingSupported,
  useVoiceRecorder,
} from '@/features/chat/services/voice-recorder'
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
  (e: 'send-audio', audio: AudioAttachment): void
  (e: 'typing'): void
  (e: 'cancel-reply'): void
}>()

const draft = ref('')
const error = ref('')
const field = ref<HTMLTextAreaElement | null>(null)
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
const canRecord = computed(() => recorderSupported && !props.disabled && !props.sending)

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
  emit('send-audio', audio)
}

const typingUsers = computed(() => props.typingUsers ?? [])

const canSend = computed(() => Boolean(draft.value.trim()) && !props.disabled && !props.sending)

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
  const parsed = ChatInputSchema.safeParse({ content: draft.value.trim() })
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
  <div class="shrink-0 px-3 pt-1 pb-3 sm:px-4 sm:pb-4">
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
      class="border-border bg-muted/50 focus-within:border-brand/50 focus-within:ring-brand/15 flex items-end gap-2 border px-2 py-1.5 transition-colors focus-within:ring-2"
      :class="replyTo ? 'rounded-b-xl rounded-t-none' : 'rounded-xl'"
      @submit.prevent="submit"
    >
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
        :placeholder="`Conversar em #${channelName}`"
        :aria-label="`Mensagem para #${channelName}`"
        class="text-foreground placeholder:text-muted-foreground max-h-40 min-h-9 flex-1 resize-none bg-transparent px-1 py-2 text-[14px] leading-snug outline-none disabled:cursor-not-allowed disabled:opacity-50"
        @input="onInput"
        @keydown="onKeydown"
      />
      <span v-if="draft.length > 1800" class="text-muted-foreground pb-2 text-[10px]">
        {{ draft.length }}/2000
      </span>
      <button
        type="submit"
        :disabled="!canSend"
        class="bg-primary text-primary-foreground hover:bg-primary/90 focus-brand mb-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg transition-colors disabled:bg-muted disabled:text-muted-foreground disabled:opacity-70"
        :aria-label="sending ? 'Enviando mensagem' : 'Enviar mensagem'"
      >
        <Loader2 v-if="sending" class="h-4 w-4 animate-spin" />
        <ArrowUp v-else class="h-4 w-4" />
      </button>
    </form>

    <p v-if="error || recorderError" class="text-destructive mt-1 px-1 text-xs">
      {{ error || recorderError }}
    </p>
  </div>
</template>
