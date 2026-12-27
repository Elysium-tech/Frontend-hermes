<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { ArrowUp, Loader2 } from '@lucide/vue'
import Avatar from '@/shared/components/ui/Avatar.vue'
import { useCallStore } from '@/features/calls/state/useCallStore'
import { userColor } from '@/shared/utils/user-color'

const call = useCallStore()
const draft = ref('')
const field = ref<HTMLTextAreaElement | null>(null)
const list = ref<HTMLElement | null>(null)
const messages = computed(() => call.callChat)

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
      <span class="text-[11px] text-neutral-500">só quem está na call</span>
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
          <p class="text-[13px] leading-snug break-words whitespace-pre-wrap text-neutral-100">
            {{ message.content }}
          </p>
          <p v-if="message.failed" class="text-[10px] text-red-400">Não foi enviada</p>
        </div>
      </div>
    </div>

    <p v-if="call.chatError" class="px-3 pb-1 text-[11px] text-red-400">{{ call.chatError }}</p>

    <form
      class="flex shrink-0 items-end gap-2 border-t border-white/10 px-2 py-2"
      @submit.prevent="submit"
    >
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
