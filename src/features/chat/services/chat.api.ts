import { api } from '@/services/api'
import type { ApiResponse } from '@/shared/types/api'
import type { Message, MessageAttachment } from '@/features/chat/types/message.schema'
import type { MediaAttachmentPayload } from '@/features/chat/services/media-upload'
import type { AudioAttachment } from '@/shared/types/audio'

export interface BackendMessageReply {
  id: string
  authorId?: string
  authorDisplayName?: string
  authorUsername?: string
  authorAvatarUrl?: string | null
  authorColor?: string | null
  content?: string
  kind?: string
  deleted?: boolean
}

// MessageDTO canônico + campos legados tolerados.
export interface BackendMessage {
  id: string
  channelId?: string
  authorId?: string
  authorDisplayName?: string
  authorUsername?: string
  authorAvatarUrl?: string | null
  authorColor?: string | null
  author?: string
  displayName?: string
  username?: string
  fallback?: string
  content?: string | string[]
  kind?: string
  audioUrl?: string | null
  audioDurationMs?: number | null
  attachments?: MessageAttachment[]
  text?: string
  body?: string
  timestamp?: string
  createdAt?: string
  updatedAt?: string
  dateLabel?: string
  badges?: string[]
  isDev?: boolean
  image?: string
  reactions?: Array<{ emoji: string; count: number }>
  isNew?: boolean
  clientMessageId?: string
  editedAt?: string | null
  deleted?: boolean
  deletedAt?: string | null
  deletedById?: string | null
  replyTo?: BackendMessageReply | null
}

export interface ChatHistoryBody {
  messages: BackendMessage[]
  nextCursor?: string | null
  lastMessageId?: string | null
}

export interface SendMessageBody {
  message: BackendMessage
  deduplicated: boolean
}

export type ChatHistoryResponse = ApiResponse<ChatHistoryBody | BackendMessage[]>

function pickAuthor(raw: BackendMessage): string {
  const shortId =
    raw.authorId && raw.authorId.length > 8 ? `${raw.authorId.slice(0, 8)}…` : (raw.authorId ?? '')
  return (
    raw.authorDisplayName ??
    raw.authorUsername ??
    raw.username ??
    raw.displayName ??
    raw.author ??
    shortId ??
    'Alguém'
  )
}

function pickContent(raw: BackendMessage): string[] {
  if (Array.isArray(raw.content)) return raw.content
  const single = raw.content ?? raw.text ?? raw.body ?? ''
  return single ? [single] : []
}

function pickTimestamp(raw: BackendMessage): string {
  const v = raw.timestamp ?? raw.createdAt
  if (!v) return new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
  const d = new Date(v)
  if (!Number.isNaN(d.getTime())) {
    return d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
  }
  return String(v)
}

export function mapBackendMessage(raw: BackendMessage): Message {
  const author = pickAuthor(raw)
  const deleted = Boolean(raw.deleted)
  const rawReply = raw.replyTo ?? null
  const replyAuthor = rawReply
    ? rawReply.authorDisplayName ?? rawReply.authorUsername ?? 'Alguém'
    : ''
  const replyDeleted = Boolean(rawReply?.deleted)
  return {
    id: raw.id,
    author,
    authorId: raw.authorId,
    authorColor: raw.authorColor ?? null,
    avatar: raw.authorAvatarUrl ?? undefined,
    fallback: raw.fallback ?? author.slice(0, 2).toUpperCase(),
    content: deleted ? [] : pickContent(raw),
    audio:
      !deleted && raw.audioUrl
        ? { url: raw.audioUrl, durationMs: Math.max(1, raw.audioDurationMs ?? 1) }
        : undefined,
    attachments: deleted ? [] : (raw.attachments ?? []),
    timestamp: pickTimestamp(raw),
    createdAt: raw.createdAt ?? raw.timestamp,
    dateLabel: raw.dateLabel,
    badges: raw.badges ?? [],
    isDev: raw.isDev ?? false,
    image: deleted ? undefined : raw.image,
    reactions: deleted ? [] : (raw.reactions ?? []),
    isNew: raw.isNew ?? false,
    editedAt: raw.editedAt ?? null,
    deleted,
    deletedAt: raw.deletedAt ?? null,
    replyTo: rawReply
      ? {
          id: rawReply.id,
          authorId: rawReply.authorId,
          author: replyAuthor,
          authorColor: rawReply.authorColor ?? null,
          avatar: rawReply.authorAvatarUrl ?? undefined,
          fallback: replyAuthor.slice(0, 2).toUpperCase(),
          excerpt: replyDeleted
            ? 'Mensagem apagada'
            : (rawReply.content ?? (rawReply.kind === 'AUDIO' ? 'Mensagem de áudio' : '')),
          deleted: replyDeleted,
          kind: rawReply.kind,
        }
      : null,
  }
}

function normalizeHistory(data: ChatHistoryBody | BackendMessage[]): {
  messages: Message[]
  nextCursor?: string | null
  lastMessageId?: string
} {
  const list = Array.isArray(data) ? data : (data.messages ?? [])
  const messages = list.map(mapBackendMessage)
  const last = Array.isArray(data)
    ? list[list.length - 1]?.id
    : (data.lastMessageId ?? list[list.length - 1]?.id)
  const nextCursor = Array.isArray(data) ? null : (data.nextCursor ?? null)
  return { messages, nextCursor, lastMessageId: last }
}

export const chatApi = {
  async history(
    channelId: string,
    params: { limit?: number; cursor?: string } = {},
  ): Promise<
    { messages: Message[]; nextCursor?: string | null; lastMessageId?: string } & {
      error?: string
      status?: number
    }
  > {
    const { data } = await api.get<ChatHistoryResponse>(
      `/channels/${encodeURIComponent(channelId)}/messages`,
      { params: { limit: params.limit ?? 50, ...(params.cursor ? { cursor: params.cursor } : {}) } },
    )
    if (!data.success) {
      return { messages: [], nextCursor: null, lastMessageId: undefined, error: data.message, status: data.status }
    }
    return normalizeHistory(data.body)
  },

  async sendRest(
    channelId: string,
    content: string,
    clientMessageId: string,
    audio?: AudioAttachment,
    replyToId?: string | null,
    attachments?: MediaAttachmentPayload[],
  ): Promise<ApiResponse<SendMessageBody>> {
    const { data } = await api.post<ApiResponse<SendMessageBody>>(
      `/channels/${encodeURIComponent(channelId)}/messages`,
      {
        content,
        clientMessageId,
        ...(audio ? { audio } : {}),
        ...(attachments?.length ? { attachments } : {}),
        ...(replyToId ? { replyToId } : {}),
      },
    )
    return data
  },

  async edit(
    channelId: string,
    messageId: string,
    content: string,
    removeAttachmentIds?: string[],
  ): Promise<ApiResponse<BackendMessage>> {
    const { data } = await api.patch<ApiResponse<BackendMessage>>(
      `/channels/${encodeURIComponent(channelId)}/messages/${encodeURIComponent(messageId)}`,
      {
        content,
        ...(removeAttachmentIds?.length ? { removeAttachmentIds } : {}),
      },
    )
    return data
  },

  async remove(
    channelId: string,
    messageId: string,
  ): Promise<ApiResponse<BackendMessage>> {
    const { data } = await api.delete<ApiResponse<BackendMessage>>(
      `/channels/${encodeURIComponent(channelId)}/messages/${encodeURIComponent(messageId)}`,
    )
    return data
  },
}
