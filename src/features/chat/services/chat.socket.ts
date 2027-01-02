import { io, type Socket } from 'socket.io-client'
import { TOKEN_STORAGE_KEY } from '@/services/api'
import type { BackendMessage } from '@/features/chat/services/chat.api'
import type { MediaAttachmentPayload } from '@/features/chat/services/media-upload'
import type { AudioAttachment } from '@/shared/types/audio'

export type ChatConnectionStatus = 'connected' | 'disconnected' | 'error'

// Contrato canônico do backend (único ponto de acoplamento).
export const ChatEvents = {
  join: 'channel:join',
  leave: 'channel:leave',
  send: 'message:send',
  message: 'message:new',
  messageUpdated: 'message:updated',
  messageDeleted: 'message:deleted',
  notification: 'notification:message',
  typing: 'typing',
  presence: 'presence:update',
  channelUnread: 'channel:unread',
  channelRead: 'channel:read',
} as const

export interface SendPayload {
  channelId: string
  content: string
  clientMessageId: string
  audio?: AudioAttachment
  attachments?: MediaAttachmentPayload[]
  replyToId?: string
}

export interface ChatAck {
  ok: boolean
  message: BackendMessage
  deduplicated: boolean
  clientMessageId: string
  error?: string
}

export interface ChatSendError {
  clientMessageId: string
  error: string
}

export interface ChannelUnreadPayload {
  channelId: string
  guildId?: string
  unreadCount: number
  mentionCount: number
}

export interface PresenceUpdate {
  userId: string
  status: string
  lastSeenAt: string | null
}

export interface MessageNotificationPayload {
  messageId: string
  channelId: string
  guildId: string
  channelName: string
  guildName: string
  guildIconUrl: string | null
  authorId: string
  authorDisplayName: string
  authorUsername: string
  authorAvatarUrl: string | null
  content: string
  kind: string
  url: string
  createdAt: string
}

// Eventos de RBAC/servidor emitidos pelo backend nas rooms guild:{id} / user:{id}.
export const GuildEvents = {
  updated: 'guild:updated',
  deleted: 'guild:deleted',
  ownerTransferred: 'guild:owner-transferred',
  memberUpdated: 'guild:member-updated',
  memberRemoved: 'guild:member-removed',
} as const

export type GuildEventType = (typeof GuildEvents)[keyof typeof GuildEvents]

export interface GuildEvent {
  type: GuildEventType
  guildId: string
  slug?: string
  userId?: string
  role?: string
  previousOwnerId?: string
  newOwnerId?: string
}

type GuildEventListener = (event: GuildEvent) => void
type StatusListener = (s: ChatConnectionStatus) => void
type MessageListener = (msg: BackendMessage) => void
type AckListener = (ack: ChatAck) => void
type ErrorListener = (err: ChatSendError) => void
type TypingListener = (info: { channelId: string; user: string }) => void
type PresenceListener = (update: PresenceUpdate) => void
type ChannelUnreadListener = (payload: ChannelUnreadPayload) => void
type MessageNotificationListener = (payload: MessageNotificationPayload) => void

let socket: Socket | null = null
let status: ChatConnectionStatus = 'disconnected'
const statusListeners = new Set<StatusListener>()
const messageListeners = new Set<MessageListener>()
const messageUpdatedListeners = new Set<MessageListener>()
const messageDeletedListeners = new Set<MessageListener>()
const ackListeners = new Set<AckListener>()
const errorListeners = new Set<ErrorListener>()
const typingListeners = new Set<TypingListener>()
const presenceListeners = new Set<PresenceListener>()
const channelUnreadListeners = new Set<ChannelUnreadListener>()
const channelReadListeners = new Set<ChannelUnreadListener>()
const messageNotificationListeners = new Set<MessageNotificationListener>()
const guildEventListeners = new Set<GuildEventListener>()

function resolveUrl(): string {
  const env = import.meta.env as Record<string, string | undefined>
  return env.VITE_SOCKET_URL ?? env.VITE_API_URL ?? '/'
}

function setStatus(next: ChatConnectionStatus) {
  if (status === next) return
  status = next
  statusListeners.forEach((cb) => cb(next))
}

function currentToken(): string | null {
  return localStorage.getItem(TOKEN_STORAGE_KEY)
}

export function getChatStatus(): ChatConnectionStatus {
  return status
}

export function onChatStatus(cb: StatusListener): () => void {
  statusListeners.add(cb)
  cb(status)
  return () => statusListeners.delete(cb)
}

export function onChatMessage(cb: MessageListener): () => void {
  messageListeners.add(cb)
  return () => messageListeners.delete(cb)
}

export function onChatMessageUpdated(cb: MessageListener): () => void {
  messageUpdatedListeners.add(cb)
  return () => messageUpdatedListeners.delete(cb)
}

export function onChatMessageDeleted(cb: MessageListener): () => void {
  messageDeletedListeners.add(cb)
  return () => messageDeletedListeners.delete(cb)
}

export function onChatAck(cb: AckListener): () => void {
  ackListeners.add(cb)
  return () => ackListeners.delete(cb)
}

export function onChatError(cb: ErrorListener): () => void {
  errorListeners.add(cb)
  return () => errorListeners.delete(cb)
}

export function onChatTyping(cb: TypingListener): () => void {
  typingListeners.add(cb)
  return () => typingListeners.delete(cb)
}

export function onChatPresence(cb: PresenceListener): () => void {
  presenceListeners.add(cb)
  return () => presenceListeners.delete(cb)
}

export function onChannelUnread(cb: ChannelUnreadListener): () => void {
  channelUnreadListeners.add(cb)
  return () => channelUnreadListeners.delete(cb)
}

export function onChannelRead(cb: ChannelUnreadListener): () => void {
  channelReadListeners.add(cb)
  return () => channelReadListeners.delete(cb)
}

export function onMessageNotification(cb: MessageNotificationListener): () => void {
  messageNotificationListeners.add(cb)
  return () => messageNotificationListeners.delete(cb)
}

export function onGuildEvent(cb: GuildEventListener): () => void {
  guildEventListeners.add(cb)
  return () => guildEventListeners.delete(cb)
}

export interface GuildUpdatedPayload {
  id: string
  slug?: string
  name: string
  description?: string | null
}
export interface GuildDeletedPayload {
  id: string
}
export interface ChannelUpdatedPayload {
  id: string
  guildId: string
  name: string
  topic?: string | null
}
export interface ChannelDeletedPayload {
  id: string
  guildId: string
}

const guildUpdatedListeners = new Set<(p: GuildUpdatedPayload) => void>()
const guildDeletedListeners = new Set<(p: GuildDeletedPayload) => void>()
const channelUpdatedListeners = new Set<(p: ChannelUpdatedPayload) => void>()
const channelDeletedListeners = new Set<(p: ChannelDeletedPayload) => void>()

export function onGuildUpdated(cb: (p: GuildUpdatedPayload) => void): () => void {
  guildUpdatedListeners.add(cb)
  return () => guildUpdatedListeners.delete(cb)
}
export function onGuildDeleted(cb: (p: GuildDeletedPayload) => void): () => void {
  guildDeletedListeners.add(cb)
  return () => guildDeletedListeners.delete(cb)
}
export function onChannelUpdated(cb: (p: ChannelUpdatedPayload) => void): () => void {
  channelUpdatedListeners.add(cb)
  return () => channelUpdatedListeners.delete(cb)
}
export function onChannelDeleted(cb: (p: ChannelDeletedPayload) => void): () => void {
  channelDeletedListeners.add(cb)
  return () => channelDeletedListeners.delete(cb)
}

function bindSocket(s: Socket) {
  s.on('connect', () => setStatus('connected'))
  s.on('disconnect', () => setStatus('disconnected'))
  s.on('connect_error', () => setStatus('error'))
  s.on(ChatEvents.message, (msg: BackendMessage) => {
    messageListeners.forEach((cb) => cb(msg))
  })
  s.on(ChatEvents.messageUpdated, (msg: BackendMessage) => {
    messageUpdatedListeners.forEach((cb) => cb(msg))
  })
  s.on(ChatEvents.messageDeleted, (msg: BackendMessage) => {
    messageDeletedListeners.forEach((cb) => cb(msg))
  })
  s.on(ChatEvents.typing, (info: { channelId: string; user: string }) => {
    typingListeners.forEach((cb) => cb(info))
  })
  s.on(ChatEvents.presence, (update: PresenceUpdate) => {
    presenceListeners.forEach((cb) => cb(update))
  })
  s.on(ChatEvents.channelUnread, (payload: ChannelUnreadPayload) => {
    channelUnreadListeners.forEach((cb) => cb(payload))
  })
  s.on(ChatEvents.channelRead, (payload: ChannelUnreadPayload) => {
    channelReadListeners.forEach((cb) => cb(payload))
  })
  s.on(ChatEvents.notification, (payload: MessageNotificationPayload) => {
    messageNotificationListeners.forEach((cb) => cb(payload))
  })
  for (const type of Object.values(GuildEvents)) {
    s.on(type, (payload?: Record<string, unknown>) => {
      const event: GuildEvent = {
        ...(payload ?? {}),
        type,
        guildId: String(payload?.guildId ?? ''),
      } as GuildEvent
      guildEventListeners.forEach((cb) => cb(event))
    })
  }
  s.on('guild:updated', (p: GuildUpdatedPayload) => {
    guildUpdatedListeners.forEach((cb) => cb(p))
  })
  s.on('guild:deleted', (p: GuildDeletedPayload) => {
    guildDeletedListeners.forEach((cb) => cb(p))
  })
  s.on('channel:updated', (p: ChannelUpdatedPayload) => {
    channelUpdatedListeners.forEach((cb) => cb(p))
  })
  s.on('channel:deleted', (p: ChannelDeletedPayload) => {
    channelDeletedListeners.forEach((cb) => cb(p))
  })
}

export function ensureChatSocket(): Socket {
  if (socket) {
    socket.auth = { token: currentToken() }
    if (!socket.connected) socket.connect()
    return socket
  }
  socket = io(resolveUrl(), {
    autoConnect: true,
    transports: ['websocket'],
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 10000,
    randomizationFactor: 0.5,
    timeout: 10000,
    auth: { token: currentToken() },
  })
  bindSocket(socket)
  return socket
}

export function disconnectChatSocket() {
  socket?.disconnect()
}

export function joinChannel(channelId: string) {
  const s = ensureChatSocket()
  s.emit(ChatEvents.join, { channelId })
}

export function leaveChannel(channelId: string) {
  socket?.emit(ChatEvents.leave, { channelId })
}

export function sendChatMessage(payload: SendPayload) {
  const s = ensureChatSocket()
  // Ack SOMENTE via callback do emit (sem listener de evento chat:ack).
  s.emit(ChatEvents.send, payload, (ack?: ChatAck) => {
    if (!ack || !ack.clientMessageId) return
    if (ack.ok) {
      ackListeners.forEach((cb) => cb(ack))
    } else {
      errorListeners.forEach((cb) =>
        cb({ clientMessageId: ack.clientMessageId, error: ack.error ?? 'Falha ao enviar mensagem' }),
      )
    }
  })
}

export function emitChatTyping(channelId: string) {
  socket?.emit(ChatEvents.typing, { channelId })
}
