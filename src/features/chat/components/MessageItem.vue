<script setup lang="ts">
import { computed, ref } from 'vue'
import { Check, Copy, Loader2, Reply } from '@lucide/vue'
import type { Message } from '@/features/chat/types/message.schema'
import AudioMessagePlayer from '@/features/chat/components/AudioMessagePlayer.vue'
import Avatar from '@/shared/components/ui/Avatar.vue'
import Badge from '@/shared/components/ui/Badge.vue'
import { vTooltip } from '@/shared/components/ui/tooltip'
import { userColor } from '@/shared/utils/user-color'

const props = defineProps<{
  message: Message & { pending?: boolean }
  grouped?: boolean
  divider?: string
}>()
const emit = defineEmits<{ (e: 'reply', payload: { author: string; excerpt: string }): void }>()

const copied = ref(false)
const dividerLabel = computed(() => props.divider ?? props.message.dateLabel)

async function copyText() {
  const text =
    props.message.content.join('\n') || (props.message.audio ? 'Mensagem de áudio' : '')
  if (!text) return
  try {
    await navigator.clipboard.writeText(text)
  } catch {
    const field = document.createElement('textarea')
    field.value = text
    document.body.appendChild(field)
    field.select()
    document.execCommand('copy')
    document.body.removeChild(field)
  }
  copied.value = true
  setTimeout(() => (copied.value = false), 1500)
}

function reply() {
  const excerpt =
    props.message.content.join(' ').trim() ||
    (props.message.audio ? 'Mensagem de áudio' : '')
  emit('reply', {
    author: props.message.author,
    excerpt: excerpt.slice(0, 120),
  })
}
</script>

<template>
  <article>
    <div v-if="dividerLabel" class="my-5 flex items-center gap-3 px-4">
      <div class="bg-border h-px flex-1" />
      <span class="text-muted-foreground text-[11px] font-semibold">{{ dividerLabel }}</span>
      <div class="bg-border h-px flex-1" />
    </div>

    <div
      class="group hover:bg-muted/40 relative px-3 sm:px-4"
      :class="[grouped ? 'py-0.5' : 'pt-2 pb-0.5', message.pending && 'opacity-60']"
    >
      <div class="flex gap-3">
        <div class="flex w-10 shrink-0 justify-center">
          <Avatar
            v-if="!grouped"
            :src="message.avatar"
            :fallback="message.fallback"
            class="h-10 w-10 text-xs"
          />
          <span
            v-else
            class="text-muted-foreground pt-1 text-[10px] opacity-0 transition-opacity group-hover:opacity-100"
          >
            {{ message.timestamp }}
          </span>
        </div>

        <div class="min-w-0 flex-1">
          <div v-if="!grouped" class="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span
              class="text-[15px] font-semibold"
              :style="{ color: userColor(message.authorId || message.author, message.authorColor) }"
            >
              {{ message.author }}
            </span>
            <Badge v-if="message.isDev" variant="brand">DEV</Badge>
            <Badge v-for="badge in message.badges" :key="badge" variant="secondary">
              {{ badge }}
            </Badge>
            <span class="text-muted-foreground text-[11px]">{{ message.timestamp }}</span>
            <span v-if="message.isNew" class="text-brand-text text-[10px] font-bold">NOVO</span>
            <span
              v-if="message.pending"
              class="text-muted-foreground inline-flex items-center gap-1 text-[11px]"
            >
              <Loader2 class="h-3 w-3 animate-spin" />
              enviando...
            </span>
          </div>

          <div
            v-if="message.image"
            class="border-border mt-1 mb-1 max-w-lg overflow-hidden rounded-xl border"
          >
            <img :src="message.image" alt="Imagem enviada" class="max-h-80 w-full object-cover" />
          </div>

          <AudioMessagePlayer
            v-if="message.audio"
            :src="message.audio.url"
            :duration-ms="message.audio.durationMs"
            class="mt-1.5 mb-1"
          />

          <p
            v-for="(line, index) in message.content"
            :key="index"
            class="text-foreground/90 text-[15px] leading-relaxed break-words whitespace-pre-wrap"
          >
            {{ line }}
          </p>

          <div v-if="message.reactions.length" class="mt-1 flex flex-wrap gap-1">
            <span
              v-for="reaction in message.reactions"
              :key="reaction.emoji"
              class="bg-brand-soft text-brand-text border-brand/20 inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs"
            >
              {{ reaction.emoji }}
              <span v-if="reaction.count" class="text-[10px] font-semibold">{{ reaction.count }}</span>
            </span>
          </div>
        </div>
      </div>

      <div
        v-if="!message.pending"
        class="border-border bg-card absolute -top-3 right-2 flex items-center gap-0.5 rounded-lg border p-0.5 opacity-0 shadow-sm transition-opacity group-focus-within:opacity-100 group-hover:opacity-100"
      >
        <button
          type="button"
          class="focus-brand text-muted-foreground hover:bg-accent hover:text-foreground flex h-8 w-8 items-center justify-center rounded-md"
          aria-label="Responder mensagem"
          v-tooltip="'Responder'"
          @click="reply"
        >
          <Reply class="h-4 w-4" />
        </button>
        <button
          type="button"
          class="focus-brand text-muted-foreground hover:bg-accent hover:text-foreground flex h-8 w-8 items-center justify-center rounded-md"
          :aria-label="copied ? 'Texto copiado' : 'Copiar texto'"
          v-tooltip="copied ? 'Copiado' : 'Copiar'"
          @click="copyText"
        >
          <Check v-if="copied" class="text-presence-online h-4 w-4" />
          <Copy v-else class="h-4 w-4" />
        </button>
      </div>
    </div>
  </article>
</template>
