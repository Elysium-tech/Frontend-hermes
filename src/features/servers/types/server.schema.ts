import { z } from 'zod'

export const ChannelSchema = z.object({
  id: z.string(),
  name: z.string(),
  icon: z.string().optional().default('hash'),
  topic: z.string().optional(),
  unread: z.boolean().optional().default(false),
  unreadCount: z.number().int().nonnegative().optional(),
  mentionCount: z.number().int().nonnegative().optional(),
})

export const ChannelGroupSchema = z.object({
  id: z.string(),
  label: z.string(),
  channels: z.array(ChannelSchema),
})

export const GuildSchema = z.object({
  id: z.string(),
  slug: z.string(),
  name: z.string(),
  short: z.string(),
  iconUrl: z.string().nullable().optional().default(null),
  active: z.boolean().optional().default(false),
})

export const ServerSchema = z.object({
  id: z.string(),
  slug: z.string(),
  name: z.string(),
  iconUrl: z.string().nullable().optional().default(null),
  groups: z.array(ChannelGroupSchema),
})

export type Channel = z.infer<typeof ChannelSchema>
export type ChannelGroup = z.infer<typeof ChannelGroupSchema>
export type Guild = z.infer<typeof GuildSchema>
export type Server = z.infer<typeof ServerSchema>

// Contrato real do backend: GET /guilds.
export interface BackendChannel {
  id: string
  name: string
  topic?: string | null
  type?: string
  unreadCount?: number
  mentionCount?: number
}

export type GuildRole = 'OWNER' | 'ADMIN' | 'MODERATOR' | 'MEMBER'

export interface BackendGuild {
  id: string
  slug: string
  name: string
  description?: string | null
  iconUrl?: string | null
  ownerId?: string
  /** Papel do usuário autenticado no servidor (RBAC do backend). */
  role?: GuildRole | string
  /** Permissões efetivas do usuário autenticado no servidor. */
  permissions?: string[]
  channels: BackendChannel[]
}

export const GUILD_PERMISSIONS = {
  guildUpdate: 'guild:update',
  guildDelete: 'guild:delete',
  guildTransferOwnership: 'guild:transfer_ownership',
  channelCreate: 'channel:create',
  channelUpdate: 'channel:update',
  channelDelete: 'channel:delete',
  memberAdd: 'member:add',
  memberRemove: 'member:remove',
  memberRole: 'member:role',
  inviteCreate: 'invite:create',
} as const

export function isValidGuildIconUrl(value: string): boolean {
  const trimmed = value.trim()
  if (!trimmed) return true
  if (trimmed.length > 500) return false
  try {
    const parsed = new URL(trimmed)
    return parsed.protocol === 'http:' || parsed.protocol === 'https:'
  } catch {
    return false
  }
}

export const CreateGuildSchema = z.object({
  name: z.string().min(2, 'Nome deve ter no mínimo 2 caracteres').max(50, 'Nome deve ter no máximo 50 caracteres'),
  description: z.string().max(200, 'Descrição deve ter no máximo 200 caracteres').optional().or(z.literal('')),
  iconUrl: z
    .string()
    .max(500, 'URL da imagem deve ter no máximo 500 caracteres')
    .refine(isValidGuildIconUrl, 'Informe uma URL http:// ou https:// válida')
    .optional()
    .or(z.literal('')),
})

export type CreateGuildInput = {
  name: string
  description?: string
  iconUrl?: string | null
}

export interface UpdateGuildInput {
  name: string
  description?: string
  slug?: string
  iconUrl?: string | null
}

export const CreateChannelSchema = z.object({
  name: z
    .string()
    .min(2, 'Nome deve ter no mínimo 2 caracteres')
    .max(50, 'Nome deve ter no máximo 50 caracteres'),
  topic: z.string().max(200, 'Tópico deve ter no máximo 200 caracteres').optional().or(z.literal('')),
  type: z.enum(['TEXT', 'VOICE']),
})

export type CreateChannelInput = z.infer<typeof CreateChannelSchema>

export function guildShort(name: string = ''): string {
  const words = (name ?? '')
    .trim()
    .split(/\s+/)
    .filter((word) => word.length > 2)
  const initials = words
    .map((word) => word.match(/[A-Za-z0-9]/)?.[0] ?? '')
    .filter(Boolean)
    .slice(0, 2)
    .join('')
  if (initials) return initials.toUpperCase()
  const fallback = name.trim().match(/[A-Za-z0-9]/)
  return (fallback ? fallback[0] : 'H').toUpperCase()
}

function channelIcon(type?: string): string {
  return type === 'VOICE' ? 'volume' : 'hash'
}

export function backendGuildToGuild(dto: BackendGuild, active: boolean): Guild {
  return {
    id: dto.id,
    slug: dto.slug || dto.id,
    name: dto.name,
    short: guildShort(dto.name),
    iconUrl: dto.iconUrl ?? null,
    active,
  }
}

export function backendGuildToServer(dto: BackendGuild): Server {
  const channels = dto.channels ?? []
  return {
    id: dto.id,
    slug: dto.slug || dto.id,
    name: dto.name ?? '',
    iconUrl: dto.iconUrl ?? null,
    groups: [
      {
        id: 'channels',
        label: channels.length ? 'CANAIS' : '',
        channels: dto.channels.map((c) => ({
          id: c.id,
          name: c.name,
          icon: channelIcon(c.type),
          topic: c.topic ?? undefined,
          unread: (c.unreadCount ?? 0) > 0,
          unreadCount: c.unreadCount ?? 0,
          mentionCount: c.mentionCount ?? 0,
        })),
      },
    ],
  }
}
