import type { MessageAttachment } from '@/features/chat/types/message.schema'
import type { MediaAttachmentPayload } from '@/features/chat/services/media-upload'

export interface CallParticipant {
  userId: string
  displayName: string
  username: string
  avatarUrl?: string | null
  color?: string | null
  joinedAt?: string
}

export interface CallChatMessage {
  id: string
  clientMessageId?: string
  userId: string
  displayName: string
  username?: string
  color?: string | null
  content: string
  kind?: string
  audioUrl?: string | null
  audioDurationMs?: number | null
  attachments?: MessageAttachment[]
  createdAt: string
}

export interface CallChatEntry extends CallChatMessage {
  pending?: boolean
  failed?: boolean
}

export interface CallParticipantsUpdate {
  guildId: string
  channelId: string
  participants: CallParticipant[]
  startedAt?: string | null
}

export interface CallChatSendPayload {
  content: string
  clientMessageId: string
  audio?: import('@/shared/types/audio').AudioAttachment
  attachments?: MediaAttachmentPayload[]
}

export interface CallChatAck {
  ok: boolean
  error?: string
  message?: CallChatMessage
  deduplicated?: boolean
  clientMessageId?: string
}
