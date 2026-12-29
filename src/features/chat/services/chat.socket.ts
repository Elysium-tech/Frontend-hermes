import { io, type Socket } from 'socket.io-client'
import { TOKEN_STORAGE_KEY } from '@/services/api'
import type { BackendMessage } from '@/features/chat/services/chat.api'

export type ChatConnectionStatus = 'connected' | 'disconnected' | 'error'

// Contrato canônico do backend (único ponto de acoplamento).
export const ChatEvents = {
  join: 'channel:join',
  leave: 'channel:leave',
  send: 'message:send',
  message: 'message:new',
  typing: 'typing',
  presence: 'presence:update',
} as const

export interface SendPayload {
  channelId: string
  content: string
  clientMessageId: string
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

export interface PresenceUpdate {
  userId: string
  status: string
  lastSeenAt: string | null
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

let socket: Socket | null = null
let status: ChatConnectionStatus = 'disconnected'
const statusListeners = new Set<StatusListener>()
const messageListeners = new Set<MessageListener>()
const ackListeners = new Set<AckListener>()
const errorListeners = new Set<ErrorListener>()
const typingListeners = new Set<TypingListener>()
const presenceListeners = new Set<PresenceListener>()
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

export function onGuildEvent(cb: GuildEventListener): () => void {
  guildEventListeners.add(cb)
  return () => guildEventListeners.delete(cb)
}

function bindSocket(s: Socket) {
  s.on('connect', () => setStatus('connected'))
  s.on('disconnect', () => setStatus('disconnected'))
  s.on('connect_error', () => setStatus('error'))
  s.on(ChatEvents.message, (msg: BackendMessage) => {
    messageListeners.forEach((cb) => cb(msg))
  })
  s.on(ChatEvents.typing, (info: { channelId: string; user: string }) => {
    typingListeners.forEach((cb) => cb(info))
  })
  s.on(ChatEvents.presence, (update: PresenceUpdate) => {
    presenceListeners.forEach((cb) => cb(update))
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
