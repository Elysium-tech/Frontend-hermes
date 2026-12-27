import { z } from 'zod'

export const MessageSchema = z.object({
  id: z.string(),
  author: z.string(),
  authorId: z.string().optional(),
  authorColor: z.string().nullable().optional(),
  avatar: z.string().optional(),
  fallback: z.string().default('??'),
  content: z.array(z.string()),
  timestamp: z.string(),
  createdAt: z.string().optional(),
  dateLabel: z.string().optional(),
  badges: z.array(z.string()).default([]),
  isDev: z.boolean().default(false),
  image: z.string().optional(),
  reactions: z.array(z.object({ emoji: z.string(), count: z.number() })).default([]),
  isNew: z.boolean().default(false),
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
