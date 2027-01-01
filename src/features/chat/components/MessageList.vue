<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { ArrowDown, Hash, Loader2 } from '@lucide/vue'
import type { Message } from '@/features/chat/types/message.schema'
import MessageItem from './MessageItem.vue'
import EmptyState from '@/shared/components/ui/EmptyState.vue'
import Button from '@/shared/components/ui/Button.vue'

const props = defineProps<{
  messages: Message[]
  loading: boolean
  loadingMore?: boolean
  hasMore?: boolean
  channelName: string
  channelId: string
}>()

const emit = defineEmits<{
  (e: 'load-more'): void
  (
    e: 'reply',
    payload: {
      messageId: string
      author: string
      excerpt: string
      avatar?: string
      color?: string | null
    },
  ): void
  (e: 'focus-composer'): void
}>()

const scroller = ref<HTMLElement | null>(null)
const atBottom = ref(true)
let previousHeight = 0

const showJump = computed(() => !atBottom.value && props.messages.length > 0)

const items = computed(() => {
  let previousDay = ''
  return props.messages.map((message, index) => {
    const previous = props.messages[index - 1]
    const currentDay = dayKey(message.createdAt)
    const divider =
      message.dateLabel ??
      (currentDay && currentDay !== previousDay ? labelForDay(message.createdAt) : undefined)
    if (currentDay) previousDay = currentDay
    const grouped =
      !divider &&
      Boolean(previous) &&
      previous.author === message.author &&
      previous.id !== message.id
    return { message, grouped, divider }
  })
})

function dayKey(value?: string) {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`
}

function labelForDay(value?: string) {
  if (!value) return ''
  const date = new Date(value)
  const today = new Date()
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate())
  const target = new Date(date.getFullYear(), date.getMonth(), date.getDate())
  const difference = Math.round((start.getTime() - target.getTime()) / 86_400_000)
  if (difference === 0) return 'Hoje'
  if (difference === 1) return 'Ontem'
  return date.toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: 'long',
    year: date.getFullYear() === today.getFullYear() ? undefined : 'numeric',
  })
}

function distanceFromBottom(element: HTMLElement) {
  return element.scrollHeight - element.scrollTop - element.clientHeight
}

function scrollToBottom(behavior: ScrollBehavior = 'auto') {
  const element = scroller.value
  if (!element) return
  element.scrollTo({ top: element.scrollHeight, behavior })
  atBottom.value = true
}

function onScroll() {
  const element = scroller.value
  if (!element) return
  atBottom.value = distanceFromBottom(element) < 64
  if (element.scrollTop < 120 && props.hasMore && !props.loadingMore && props.messages.length) {
    previousHeight = element.scrollHeight
    emit('load-more')
  }
}

watch(
  () => props.loadingMore,
  async (loading, wasLoading) => {
    if (loading || !wasLoading || !previousHeight) return
    await nextTick()
    const element = scroller.value
    if (element) element.scrollTop += element.scrollHeight - previousHeight
    previousHeight = 0
  },
)

watch(
  () => props.channelId,
  async () => {
    atBottom.value = true
    await nextTick()
    scrollToBottom()
  },
)

watch(
  () => props.messages.at(-1)?.id,
  async () => {
    if (!atBottom.value) return
    await nextTick()
    scrollToBottom('smooth')
  },
)

watch(
  () => props.loading,
  async (loading) => {
    if (loading) return
    await nextTick()
    scrollToBottom()
  },
)

onMounted(() => scrollToBottom())
</script>

<template>
  <div class="relative flex min-h-0 flex-1 flex-col">
    <div ref="scroller" class="flex-1 overflow-y-auto overscroll-contain py-2 scrollbar-thin" @scroll.passive="onScroll">
      <div v-if="loading && !messages.length" class="space-y-4 px-4 py-4">
        <div v-for="i in 6" :key="i" class="flex animate-pulse gap-3">
          <div class="bg-muted h-10 w-10 shrink-0 rounded-full" />
          <div class="flex-1 space-y-2">
            <div class="bg-muted h-3 w-40 rounded" />
            <div class="bg-muted h-3 w-3/4 rounded" />
          </div>
        </div>
      </div>

      <div v-else-if="!messages.length" class="flex h-full items-center justify-center">
        <EmptyState
          :icon="Hash"
          :title="`Nenhuma mensagem em #${channelName}`"
          description="Este canal está em silêncio. Envie a primeira mensagem para começar a conversa."
        >
          <Button variant="outline" size="sm" @click="emit('focus-composer')">
            Escrever a primeira
          </Button>
        </EmptyState>
      </div>

      <template v-else>
        <div v-if="loadingMore" class="flex justify-center py-3">
          <Loader2 class="text-muted-foreground h-5 w-5 animate-spin" />
        </div>
        <MessageItem
          v-for="item in items"
          :key="item.message.id"
          :message="item.message"
          :grouped="item.grouped"
          :divider="item.divider"
          @reply="emit('reply', $event)"
        />
      </template>
    </div>

    <Transition
      enter-active-class="transition duration-150"
      enter-from-class="opacity-0 translate-y-1"
      leave-active-class="transition duration-100"
      leave-to-class="opacity-0"
    >
      <button
        v-if="showJump"
        type="button"
        class="border-border bg-card text-foreground focus-brand absolute right-4 bottom-3 inline-flex h-9 items-center gap-2 rounded-full border px-3 text-xs font-semibold shadow-lg"
        @click="scrollToBottom('smooth')"
      >
        <ArrowDown class="h-4 w-4" />
        Ir para o fim
      </button>
    </Transition>
  </div>
</template>
