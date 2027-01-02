import { z } from 'zod'

export const MessageAudioSchema = z.object({
  url: z.string().min(1),
  durationMs: z.number().int().positive(),
  mimeType: z.string().optional(),
})

export const MessageAttachmentSchema = z.object({
  id: z.string().optional(),
  type: z.enum(['IMAGE', 'VIDEO']),
  url: z.string().min(1),
  mimeType: z.string().min(1),
  size: z.number().int().positive(),
  width: z.number().int().nullable().optional(),
  height: z.number().int().nullable().optional(),
  durationMs: z.number().int().nullable().optional(),
})

export type MessageAttachment = z.infer<typeof MessageAttachmentSchema>

export const MessageReplySchema = z.object({
  id: z.string(),
  author: z.string(),
  authorId: z.string().optional(),
  authorColor: z.string().nullable().optional(),
  avatar: z.string().optional(),
  fallback: z.string().default('??'),
  excerpt: z.string().default(''),
  deleted: z.boolean().default(false),
  kind: z.string().optional(),
})

export const MessageSchema = z.object({
  id: z.string(),
  author: z.string(),
  authorId: z.string().optional(),
  authorColor: z.string().nullable().optional(),
  avatar: z.string().optional(),
  fallback: z.string().default('??'),
  content: z.array(z.string()),
  audio: MessageAudioSchema.optional(),
  attachments: z.array(MessageAttachmentSchema).default([]),
  timestamp: z.string(),
  createdAt: z.string().optional(),
  dateLabel: z.string().optional(),
  badges: z.array(z.string()).default([]),
  isDev: z.boolean().default(false),
  image: z.string().optional(),
  reactions: z.array(z.object({ emoji: z.string(), count: z.number() })).default([]),
  isNew: z.boolean().default(false),
  editedAt: z.string().nullable().optional(),
  deleted: z.boolean().default(false),
  deletedAt: z.string().nullable().optional(),
  replyTo: MessageReplySchema.nullable().optional(),
})

export const ChatInputSchema = z.object({
  content: z.string().min(1, 'Digite uma mensagem').max(2000),
})

export interface TypingUser {
  id: string
  name: string
  color?: string | null
}

export type Message = z.infer<typeof MessageSchema>
export type MessageReply = z.infer<typeof MessageReplySchema>
