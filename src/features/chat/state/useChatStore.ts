import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { chatApi, mapBackendMessage, type BackendMessage } from '@/features/chat/services/chat.api'
import {
  disconnectChatSocket,
  emitChatTyping,
  ensureChatSocket,
  joinChannel,
  leaveChannel,
  onChatAck,
  onChatError,
  onChatMessage,
  onChatMessageDeleted,
  onChatMessageUpdated,
  onChatStatus,
  onChatTyping,
  sendChatMessage,
  type ChatConnectionStatus,
} from '@/features/chat/services/chat.socket'
import type { Message, TypingUser } from '@/features/chat/types/message.schema'
import type { MediaAttachmentPayload } from '@/features/chat/services/media-upload'
import { useAuthStore } from '@/features/auth/state/useAuthStore'
import { useMembersStore } from '@/features/members/state/useMembersStore'
import { newClientId } from '@/shared/utils/client-id'
import { playNotificationSound } from '@/shared/services/sound-effects'
import type { AudioAttachment } from '@/shared/types/audio'

export type ChatMessage = Message & {
  clientMessageId?: string
  pending?: boolean
  channelId?: string
}

let socketBound = false

export const useChatStore = defineStore('chat', () => {
  const byChannel = ref<Record<string, ChatMessage[]>>({})
  const lastMessageId = ref<Record<string, string>>({})
  const nextCursor = ref<Record<string, string | null>>({})
  const pendingByClientId = ref<Record<string, string>>({})
  const typingByChannel = ref<Record<string, TypingUser[]>>({})
  const typingTimers = new Map<string, ReturnType<typeof setTimeout>>()
  const members = useMembersStore()
  const loading = ref(false)
  const loadingMore = ref(false)
  const sending = ref(false)
  const error = ref('')
  const activeChannelId = ref<string>('')
  const connection = ref<ChatConnectionStatus>('disconnected')

  const messages = computed<ChatMessage[]>(() => byChannel.value[activeChannelId.value] ?? [])
  const typingEntries = computed<TypingUser[]>(() =>
    (typingByChannel.value[activeChannelId.value] ?? []).map((user) =>
      resolveTypingEntry(user.id, user.name, user.color),
    ),
  )
  const typingUsers = computed<string[]>(() => typingEntries.value.map((user) => user.name))

  function resolveTypingEntry(
    userId: string,
    fallbackName?: string,
    fallbackColor?: string | null,
  ): TypingUser {
    const member = members.members.find((item) => item.id === userId)
    return {
      id: userId,
      name: member?.name || fallbackName || userId.slice(0, 8),
      color: member?.color ?? fallbackColor ?? null,
    }
  }

  function ensureChannel(channelId: string) {
    if (!byChannel.value[channelId]) byChannel.value[channelId] = []
  }

  function confirmPending(channelId: string, clientMessageId: string, raw: BackendMessage) {
    const tempId = pendingByClientId.value[clientMessageId]
    const mapped = mapBackendMessage(raw)
    ensureChannel(channelId)
    const list = byChannel.value[channelId]
    if (tempId) {
      const idx = list.findIndex((m) => m.id === tempId)
      const next: ChatMessage = { ...mapped, channelId, pending: false, clientMessageId }
      if (idx >= 0) list[idx] = next
      else list.push(next)
      delete pendingByClientId.value[clientMessageId]
    } else {
      upsertIncoming(channelId, raw)
    }
    if (mapped.id) lastMessageId.value[channelId] = mapped.id
  }

  function bindSocketOnce() {
    if (socketBound) return
    socketBound = true
    onChatStatus((s) => {
      connection.value = s
    })
    onChatMessage((raw: BackendMessage) => {
      const channelId = raw.channelId ?? activeChannelId.value
      upsertIncoming(channelId, raw)
    })
    onChatMessageUpdated((raw: BackendMessage) => applyMessageUpdate(raw))
    onChatMessageDeleted((raw: BackendMessage) => applyMessageUpdate(raw))
    onChatAck((ack) => {
      // Ack chega SOMENTE via callback do emit; valida ok + clientMessageId.
      if (!ack.ok || !ack.clientMessageId) {
        failPending(ack.clientMessageId, ack.error ?? 'Falha ao enviar mensagem')
        return
      }
      const channelId = ack.message.channelId ?? activeChannelId.value
      confirmPending(channelId, ack.clientMessageId, ack.message)
    })
    onChatError((err) => {
      failPending(err.clientMessageId, err.error)
    })
    onChatTyping((info) => {
      const entry = resolveTypingEntry(info.user)
      const current = typingByChannel.value[info.channelId] ?? []
      const exists = current.some((item) => item.id === info.user)
      typingByChannel.value[info.channelId] = exists
        ? current.map((item) => (item.id === info.user ? { ...entry } : item))
        : [...current, entry]
      const timerKey = `${info.channelId}:${info.user}`
      const existingTimer = typingTimers.get(timerKey)
      if (existingTimer) clearTimeout(existingTimer)
      typingTimers.set(
        timerKey,
        setTimeout(() => {
          typingByChannel.value[info.channelId] = (
            typingByChannel.value[info.channelId] ?? []
          ).filter((item) => item.id !== info.user)
          typingTimers.delete(timerKey)
        }, 3000),
      )
    })
  }

  function upsertIncoming(channelId: string, raw: BackendMessage) {
    ensureChannel(channelId)
    const mapped: ChatMessage = { ...mapBackendMessage(raw), channelId, pending: false }
    let insertedIncoming = false
    // Se chegou eco da mensagem otimista, confirma o pendente.
    if (raw.clientMessageId && pendingByClientId.value[raw.clientMessageId]) {
      const tempId = pendingByClientId.value[raw.clientMessageId]
      const list = byChannel.value[channelId]
      const idx = list.findIndex((m) => m.id === tempId)
      if (idx >= 0) list[idx] = { ...mapped, clientMessageId: raw.clientMessageId }
      else list.push({ ...mapped, clientMessageId: raw.clientMessageId })
      delete pendingByClientId.value[raw.clientMessageId]
    } else {
      const list = byChannel.value[channelId]
      if (!list.some((m) => m.id === mapped.id)) {
        list.push(mapped)
        insertedIncoming = true
      }
    }
    if (insertedIncoming) {
      const auth = useAuthStore()
      if (mapped.authorId !== auth.user?.id) {
        playNotificationSound('message-notification', { status: auth.user?.status })
      }
    }
    if (mapped.id) lastMessageId.value[channelId] = mapped.id
  }

  function syncReplyPreviews(updated: ChatMessage) {
    const excerpt = updated.deleted
      ? 'Mensagem apagada'
      : updated.content.join('\n').trim() || (updated.audio ? 'Mensagem de áudio' : '')
    for (const list of Object.values(byChannel.value)) {
      for (const item of list) {
        if (item.replyTo?.id !== updated.id) continue
        item.replyTo = {
          ...item.replyTo,
          author: updated.author,
          authorColor: updated.authorColor ?? null,
          avatar: updated.avatar,
          fallback: updated.fallback,
          excerpt,
          deleted: Boolean(updated.deleted),
        }
      }
    }
  }

  function applyMessageUpdate(raw: BackendMessage) {
    const channelId = raw.channelId ?? activeChannelId.value
    ensureChannel(channelId)
    const mapped: ChatMessage = { ...mapBackendMessage(raw), channelId, pending: false }
    const list = byChannel.value[channelId]
    const idx = list.findIndex((m) => m.id === mapped.id)
    if (idx >= 0) {
      list[idx] = { ...list[idx], ...mapped }
    } else {
      list.push(mapped)
    }
    syncReplyPreviews(mapped)
  }

  function failPending(clientMessageId: string, message?: string) {
    if (message) error.value = message
    markPendingFailed(clientMessageId)
  }

  function handleUnauthorized(status?: number) {
    if (status === 401) {
      const auth = useAuthStore()
      auth.clearSession()
      disconnectChatSocket()
    }
  }

  async function load(channelId = ''): Promise<void> {
    if (!channelId) {
      error.value = 'Nenhum canal selecionado.'
      return
    }
    activeChannelId.value = channelId
    ensureChannel(channelId)
    // Cache por canal: troca de canal usa histórico só se vazio.
    if (byChannel.value[channelId].length > 0) return
    loading.value = true
    error.value = ''
    const res = await chatApi.history(channelId, { limit: 50 })
    loading.value = false
    if (res.error) {
      error.value = res.status === 404 ? 'Canal não encontrado ou sem acesso. Escolha outro canal.' : res.error
      handleUnauthorized(res.status)
      return
    }
    byChannel.value[channelId] = (res.messages as ChatMessage[]).map((m) => ({ ...m, channelId }))
    nextCursor.value[channelId] = res.nextCursor ?? null
    if (res.lastMessageId) lastMessageId.value[channelId] = res.lastMessageId
  }

  async function loadMore(channelId?: string): Promise<void> {
    const id = channelId ?? activeChannelId.value
    const cursor = nextCursor.value[id]
    if (!cursor || loadingMore.value) return
    loadingMore.value = true
    const res = await chatApi.history(id, { limit: 50, cursor })
    loadingMore.value = false
    if (res.error) {
      error.value = res.status === 404 ? 'Canal não encontrado ou sem acesso. Escolha outro canal.' : res.error
      handleUnauthorized(res.status)
      return
    }
    ensureChannel(id)
    const incoming = (res.messages as ChatMessage[]).map((m) => ({ ...m, channelId: id }))
    const existing = new Set(byChannel.value[id].map((m) => m.id))
    byChannel.value[id] = [...incoming.filter((m) => !existing.has(m.id)), ...byChannel.value[id]]
    nextCursor.value[id] = res.nextCursor ?? null
  }

  async function refresh(channelId?: string): Promise<void> {
    const id = channelId ?? activeChannelId.value
    byChannel.value[id] = []
    nextCursor.value[id] = null
    // Força reload ignorando o cache.
    loading.value = true
    error.value = ''
    const res = await chatApi.history(id, { limit: 50 })
    loading.value = false
    if (res.error) {
      error.value = res.status === 404 ? 'Canal não encontrado ou sem acesso. Escolha outro canal.' : res.error
      handleUnauthorized(res.status)
      return
    }
    byChannel.value[id] = (res.messages as ChatMessage[]).map((m) => ({ ...m, channelId: id }))
    nextCursor.value[id] = res.nextCursor ?? null
    if (res.lastMessageId) lastMessageId.value[id] = res.lastMessageId
  }

  async function setActive(channelId: string): Promise<void> {
    if (!channelId) {
      error.value = 'Nenhum canal selecionado.'
      return
    }
    const prev = activeChannelId.value
    if (prev && prev !== channelId) leaveChannel(prev)
    activeChannelId.value = channelId
    ensureChannel(channelId)
    bindSocketOnce()
    ensureChatSocket()
    joinChannel(channelId)
    await load(channelId)
  }

  function markPendingFailed(clientMessageId: string) {
    const tempId = pendingByClientId.value[clientMessageId]
    if (!tempId) return
    const list = byChannel.value[activeChannelId.value] ?? []
    const msg = list.find((m) => m.id === tempId)
    if (msg) msg.pending = false
    delete pendingByClientId.value[clientMessageId]
  }

  async function send(
    content: string,
    channelId?: string,
    audio?: AudioAttachment,
    replyToId?: string | null,
    attachments?: MediaAttachmentPayload[],
  ): Promise<boolean> {
    const target = channelId ?? activeChannelId.value
    const text = content.trim()
    const mediaList = attachments ?? []
    if (!text && !audio && !mediaList.length) return false
    const auth = useAuthStore()
    bindSocketOnce()
    ensureChannel(target)
    error.value = ''

    const clientMessageId = newClientId()
    const name = auth.displayName || 'Você'
    const fallback = auth.initials || name.slice(0, 2).toUpperCase()
    const tempId = `pending-${clientMessageId}`
    const replied = replyToId
      ? (byChannel.value[target] ?? []).find((m) => m.id === replyToId)
      : undefined
    const replyPreview = replied
      ? {
          id: replied.id,
          authorId: replied.authorId,
          author: replied.author,
          authorColor: replied.authorColor ?? null,
          avatar: replied.avatar,
          fallback: replied.fallback,
          excerpt: replied.deleted
            ? 'Mensagem apagada'
            : replied.content.join('\n').trim() || (replied.audio ? 'Mensagem de áudio' : ''),
          deleted: Boolean(replied.deleted),
          kind: replied.audio ? 'AUDIO' : 'TEXT',
        }
      : null
    const optimistic: ChatMessage = {
      id: tempId,
      author: name,
      authorId: auth.user?.id,
      authorColor: auth.user?.nameColor ?? null,
      avatar: auth.user?.avatarUrl ?? undefined,
      fallback,
      content: text ? [text] : [],
      audio,
      attachments: mediaList.map((item) => ({
        ...item,
        id: `pending-att-${clientMessageId}`,
      })),
      timestamp: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
      badges: [],
      isDev: false,
      isNew: false,
      reactions: [],
      editedAt: null,
      deleted: false,
      deletedAt: null,
      replyTo: replyPreview,
      clientMessageId,
      pending: true,
      channelId: target,
    }
    byChannel.value[target].push(optimistic)
    pendingByClientId.value[clientMessageId] = tempId
    sending.value = true

    // Timeout de ack: se não confirmar, tenta REST uma vez.
    const ackTimeout = setTimeout(async () => {
      if (!pendingByClientId.value[clientMessageId]) return
      const res = await chatApi.sendRest(
        target,
        text,
        clientMessageId,
        audio,
        replyToId,
        mediaList.length ? mediaList : undefined,
      )
      sending.value = false
      if (!res.success) {
        error.value = res.message
        handleUnauthorized(res.status)
        markPendingFailed(clientMessageId)
        return
      }
      upsertIncoming(target, { ...res.body.message, channelId: target, clientMessageId })
    }, 8000)

    try {
      ensureChatSocket()
      joinChannel(target)
      sendChatMessage({
        channelId: target,
        content: text,
        clientMessageId,
        ...(audio ? { audio } : {}),
        ...(mediaList.length ? { attachments: mediaList } : {}),
        ...(replyToId ? { replyToId } : {}),
      })
    } catch {
      // Socket indisponível: cai direto no REST.
      clearTimeout(ackTimeout)
      const res = await chatApi.sendRest(
        target,
        text,
        clientMessageId,
        audio,
        replyToId,
        mediaList.length ? mediaList : undefined,
      )
      sending.value = false
      if (!res.success) {
        error.value = res.message
        handleUnauthorized(res.status)
        markPendingFailed(clientMessageId)
        return false
      }
      upsertIncoming(target, { ...res.body.message, channelId: target, clientMessageId })
      return true
    }

    // Libera "enviando" quando o ack chegar; o timeout de 8s faz fallback REST.
    const releaseIfAcked = setInterval(() => {
      if (!pendingByClientId.value[clientMessageId]) {
        clearTimeout(ackTimeout)
        clearInterval(releaseIfAcked)
        sending.value = false
      }
    }, 500)
    return true
  }

  async function sendActive(content: string, replyToId?: string | null): Promise<boolean> {
    return send(content, activeChannelId.value, undefined, replyToId)
  }

  async function sendAudio(
    audio: AudioAttachment,
    channelId?: string,
    replyToId?: string | null,
  ): Promise<boolean> {
    return send('', channelId, audio, replyToId)
  }

  async function sendMedia(
    attachments: MediaAttachmentPayload[],
    caption = '',
    channelId?: string,
    replyToId?: string | null,
  ): Promise<boolean> {
    return send(caption, channelId, undefined, replyToId, attachments)
  }

  async function editMessage(
    messageId: string,
    content: string,
    channelId?: string,
    removeAttachmentIds?: string[],
  ): Promise<boolean> {
    const target = channelId ?? activeChannelId.value
    const list = byChannel.value[target] ?? []
    const message = list.find((m) => m.id === messageId)
    const text = content.trim()
    const removeSet = new Set(removeAttachmentIds ?? [])
    const remainingAttachments = (message?.attachments ?? []).filter(
      (att) => !att.id || !removeSet.has(att.id),
    )
    if (
      !message ||
      message.pending ||
      message.deleted ||
      (!text && remainingAttachments.length === 0)
    ) {
      return false
    }

    const previousContent = [...message.content]
    const previousAttachments = [...message.attachments]
    const previousEditedAt = message.editedAt ?? null
    message.content = text ? [text] : []
    if (removeSet.size > 0) {
      message.attachments = remainingAttachments
    }
    message.editedAt = new Date().toISOString()
    error.value = ''

    const res = await chatApi.edit(target, messageId, text, removeAttachmentIds)
    if (!res.success) {
      message.content = previousContent
      message.attachments = previousAttachments
      message.editedAt = previousEditedAt
      error.value = res.message || 'Não foi possível editar a mensagem'
      handleUnauthorized(res.status)
      return false
    }
    const mapped: ChatMessage = { ...mapBackendMessage(res.body), channelId: target, pending: false }
    const idx = list.findIndex((m) => m.id === messageId)
    if (idx >= 0) list[idx] = { ...list[idx], ...mapped }
    syncReplyPreviews(mapped)
    return true
  }

  async function deleteMessage(messageId: string, channelId?: string): Promise<boolean> {
    const target = channelId ?? activeChannelId.value
    const list = byChannel.value[target] ?? []
    const message = list.find((m) => m.id === messageId)
    if (!message) return false
    if (message.deleted) return true

    const snapshot = {
      content: [...message.content],
      audio: message.audio,
      image: message.image,
      reactions: [...message.reactions],
      deleted: message.deleted,
      deletedAt: message.deletedAt ?? null,
    }
    message.deleted = true
    message.deletedAt = new Date().toISOString()
    message.content = []
    message.audio = undefined
    message.image = undefined
    message.reactions = []
    error.value = ''

    const res = await chatApi.remove(target, messageId)
    if (!res.success) {
      message.content = snapshot.content
      message.audio = snapshot.audio
      message.image = snapshot.image
      message.reactions = snapshot.reactions
      message.deleted = snapshot.deleted
      message.deletedAt = snapshot.deletedAt
      error.value = res.message || 'Não foi possível apagar a mensagem'
      handleUnauthorized(res.status)
      return false
    }
    const mapped: ChatMessage = { ...mapBackendMessage(res.body), channelId: target, pending: false }
    const idx = list.findIndex((m) => m.id === messageId)
    if (idx >= 0) list[idx] = { ...list[idx], ...mapped }
    syncReplyPreviews(mapped)
    return true
  }

  function notifyTyping(channelId?: string) {
    emitChatTyping(channelId ?? activeChannelId.value)
  }

  function resetChat() {
    typingTimers.forEach((timer) => clearTimeout(timer))
    typingTimers.clear()
    byChannel.value = {}
    lastMessageId.value = {}
    nextCursor.value = {}
    pendingByClientId.value = {}
    typingByChannel.value = {}
    error.value = ''
    loading.value = false
    loadingMore.value = false
    sending.value = false
  }

  return {
    byChannel,
    messages,
    loading,
    loadingMore,
    sending,
    error,
    activeChannelId,
    connection,
    lastMessageId,
    nextCursor,
    pendingByClientId,
    typingUsers,
    typingEntries,
    typingByChannel,
    load,
    loadMore,
    refresh,
    setActive,
    editMessage,
    deleteMessage,
    send,
    sendActive,
    sendAudio,
    sendMedia,
    notifyTyping,
    resetChat,
  }
})
