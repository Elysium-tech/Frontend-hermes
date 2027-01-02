import { mockDelay } from '@/services/api'
import type { Message } from '@/features/chat/types/message.schema'

export const mockMessages: Message[] = [
  {
    id: 'm1',
    author: 'Monkey Coffee',
    fallback: 'MC',
    content: [],
    timestamp: 'Ontem às 21:15',
    badges: ['100%'],
    isDev: false,
    isNew: false,
    deleted: false,
    attachments: [],
    image: 'https://images.unsplash.com/photo-1580327344181-c1163234e5a0?q=80&w=1200&auto=format&fit=crop',
    reactions: [
      { emoji: '🔥', count: 1 },
      { emoji: '🙂', count: 0 },
    ],
  },
  {
    id: 'm2',
    author: 'Monkey Coffee',
    fallback: 'MC',
    content: ['hytale', 'top'],
    timestamp: 'Ontem às 21:15',
    badges: ['100%'],
    isDev: false,
    isNew: false,
    deleted: false,
    attachments: [],
    reactions: [],
  },
  {
    id: 'm3',
    author: 'João',
    fallback: 'JO',
    content: [
      'incrível que o que tem hoje não é nem 10% do conteudo planejado',
      'em outubro vai sair o capitulo 1',
      'do modo aventura/historia',
    ],
    timestamp: '11:31',
    dateLabel: '26 de setembro de 2026',
    badges: [],
    isDev: true,
    isNew: false,
    deleted: false,
    attachments: [],
    reactions: [],
  },
  {
    id: 'm4',
    author: 'Monkey Coffee',
    fallback: 'MC',
    content: ['tenho um amigo que jogava hytale', 'ele ta hypado ainda'],
    timestamp: '16:04',
    badges: ['100%'],
    isDev: false,
    isNew: true,
    deleted: false,
    attachments: [],
    reactions: [],
  },
]

export const chatService = {
  listMessages(_channelId: string) {
    return mockDelay(mockMessages)
  },
}
