import { ref } from 'vue'
import { defineStore } from 'pinia'
import { chatService } from '@/features/chat/services/chat.mock'
import type { Message } from '@/features/chat/types/message.schema'

export const useChatStore = defineStore('chat', () => {
  const messages = ref<Message[]>([])
  const loading = ref(false)

  async function load(channelId = 'midia') {
    loading.value = true
    messages.value = await chatService.listMessages(channelId)
    loading.value = false
  }

  function send(content: string) {
    messages.value.push({
      id: `m-${Date.now()}`,
      author: 'João',
      fallback: 'JO',
      content: [content],
      timestamp: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
      badges: [],
      isDev: true,
      isNew: false,
      reactions: [],
    })
  }

  return { messages, loading, load, send }
})
