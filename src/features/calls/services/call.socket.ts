import {
  ensureChatSocket,
  getChatStatus,
  onChatStatus,
  type ChatConnectionStatus,
} from '@/features/chat/services/chat.socket'
import type {
  CallChatAck,
  CallChatMessage,
  CallChatSendPayload,
  CallParticipant,
  CallParticipantsUpdate,
} from '@/features/calls/types/call.types'

// Contrato canônico do signaling (espelha call.service.ts / socket.ts do backend).
export const CallEvents = {
  join: 'call:join',
  signal: 'call:signal',
  leave: 'call:leave',
  participants: 'call:participants',
  chatSend: 'call:chat:send',
  chatMessage: 'call:chat:message',
} as const

/** Tipos de sinal trafegados em call:signal (data carrega SDP/ICE ou estado). */
export const CallSignalType = {
  announce: 'announce',
  offer: 'offer',
  answer: 'answer',
  ice: 'ice',
  bye: 'bye',
  share: 'share',
} as const

export type CallSignalTypeValue = (typeof CallSignalType)[keyof typeof CallSignalType]

export interface CallJoinPayload {
  guildId: string
  channelId: string
  userId: string
}

export interface CallSignalPayload {
  from: string
  to: string
  type: string
  data: unknown
}

export interface CallLeavePayload {
  room: string
}

/** Ack do backend. call:join devolve a room canônica, roster e chat da call. */
export interface CallAck {
  ok: boolean
  error?: string
  code?: string
  room?: string
  guildId?: string
  channelId?: string
  startedAt?: string | null
  participants?: CallParticipant[]
  chat?: CallChatMessage[]
}

export type CallSocketStatus = ChatConnectionStatus

/** Room canônica do backend: `call:{guildId}:{channelId}`. */
export function roomForCall(guildId: string, channelId: string): string {
  return `call:${guildId}:${channelId}`
}

type SignalListener = (payload: CallSignalPayload) => void
type JoinListener = (payload: CallJoinPayload) => void
type LeaveListener = (payload: CallLeavePayload) => void
type ParticipantsListener = (update: CallParticipantsUpdate) => void
type ChatListener = (message: CallChatMessage) => void

const signalListeners = new Set<SignalListener>()
const joinListeners = new Set<JoinListener>()
const leaveListeners = new Set<LeaveListener>()
const participantsListeners = new Set<ParticipantsListener>()
const chatListeners = new Set<ChatListener>()
let bound = false

function ensureBound() {
  if (bound) return
  bound = true
  const socket = ensureChatSocket()
  // O backend hoje só faz broadcast de call:signal; join/leave são reservados
  // para evolução do contrato e ficam escutados de forma tolerante.
  socket.on(CallEvents.join, (payload: CallJoinPayload) => {
    joinListeners.forEach((cb) => cb(payload))
  })
  socket.on(CallEvents.signal, (payload: CallSignalPayload) => {
    signalListeners.forEach((cb) => cb(payload))
  })
  socket.on(CallEvents.leave, (payload: CallLeavePayload) => {
    leaveListeners.forEach((cb) => cb(payload))
  })
  socket.on(CallEvents.participants, (update: CallParticipantsUpdate) => {
    participantsListeners.forEach((cb) => cb(update))
  })
  socket.on(CallEvents.chatMessage, (message: CallChatMessage) => {
    chatListeners.forEach((cb) => cb(message))
  })
}

function subscribe<T>(set: Set<(payload: T) => void>, cb: (payload: T) => void): () => void {
  ensureBound()
  set.add(cb)
  return () => {
    set.delete(cb)
  }
}

export const callSocket = {
  join(payload: CallJoinPayload, ack?: (result: CallAck) => void) {
    ensureBound()
    ensureChatSocket().emit(CallEvents.join, payload, (result?: CallAck) => {
      if (result) ack?.(result)
    })
  },

  signal(payload: CallSignalPayload, ack?: (result: CallAck) => void) {
    ensureBound()
    ensureChatSocket().emit(CallEvents.signal, payload, (result?: CallAck) => {
      if (result) ack?.(result)
    })
  },

  leave(payload: CallLeavePayload, ack?: (result: CallAck) => void) {
    ensureBound()
    ensureChatSocket().emit(CallEvents.leave, payload, (result?: CallAck) => {
      if (result) ack?.(result)
    })
  },

  sendChat(payload: CallChatSendPayload, ack?: (result: CallChatAck) => void) {
    ensureBound()
    ensureChatSocket().emit(CallEvents.chatSend, payload, (result?: CallChatAck) => {
      if (result) ack?.(result)
    })
  },

  onSignal(cb: SignalListener): () => void {
    return subscribe(signalListeners, cb)
  },

  onJoin(cb: JoinListener): () => void {
    return subscribe(joinListeners, cb)
  },

  onLeave(cb: LeaveListener): () => void {
    return subscribe(leaveListeners, cb)
  },

  onParticipants(cb: ParticipantsListener): () => void {
    return subscribe(participantsListeners, cb)
  },

  onChatMessage(cb: ChatListener): () => void {
    return subscribe(chatListeners, cb)
  },

  status(): CallSocketStatus {
    return getChatStatus()
  },

  onStatus(cb: (status: CallSocketStatus) => void): () => void {
    return onChatStatus(cb)
  },
}
