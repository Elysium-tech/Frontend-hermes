import { z } from 'zod'

export const PresenceSchema = z.enum(['online', 'idle', 'dnd', 'offline'])

export const MemberSchema = z.object({
  id: z.string(),
  name: z.string(),
  username: z.string().optional(),
  role: z.string().optional(),
  roleLabel: z.string().optional(),
  avatarUrl: z.string().nullable().optional(),
  color: z.string().nullable().optional(),
  presence: PresenceSchema.optional(),
  bot: z.boolean().default(false),
  fallback: z.string().default('??'),
})

export const MemberGroupSchema = z.object({
  id: z.string(),
  label: z.string(),
  members: z.array(MemberSchema),
})

export type Presence = z.infer<typeof PresenceSchema>
export type Member = z.infer<typeof MemberSchema>
export type MemberGroup = z.infer<typeof MemberGroupSchema>

export interface BackendMember {
  userId: string
  role: string
  displayName?: string | null
  username?: string | null
  avatarUrl?: string | null
  color?: string | null
  status?: string | null
  lastSeenAt?: string | null
}

export interface ChannelMembersBody {
  members: BackendMember[]
}

const ROLE_ORDER = ['OWNER', 'ADMIN', 'MODERATOR', 'MEMBER']
const ROLE_LABELS: Record<string, string> = {
  OWNER: 'Dono',
  ADMIN: 'Administrador',
  MODERATOR: 'Moderador',
  MEMBER: 'Membro',
}
const ROLE_RANK: Record<string, number> = {
  OWNER: 4,
  ADMIN: 3,
  MODERATOR: 2,
  MEMBER: 1,
}
export const ASSIGNABLE_ROLES = ['ADMIN', 'MODERATOR', 'MEMBER'] as const
export type AssignableRole = (typeof ASSIGNABLE_ROLES)[number]

export function roleRank(role?: string | null): number {
  return ROLE_RANK[(role ?? 'MEMBER').toUpperCase()] ?? 1
}
const PRESENCE_ORDER: Presence[] = ['online', 'idle', 'dnd', 'offline']
const PRESENCE_LABELS: Record<Presence, string> = {
  online: 'Disponível',
  idle: 'Ausente',
  dnd: 'Não perturbe',
  offline: 'Offline',
}

export function roleLabel(role?: string): string {
  if (!role) return ''
  return ROLE_LABELS[role.toUpperCase()] ?? role
}

export function presenceFromStatus(status?: string | null): Presence {
  switch (status) {
    case 'ONLINE':
      return 'online'
    case 'IDLE':
      return 'idle'
    case 'DO_NOT_DISTURB':
      return 'dnd'
    default:
      return 'offline'
  }
}

function initialsOf(name: string): string {
  const clean = name.trim()
  return (clean.slice(0, 2) || '??').toUpperCase()
}

function groupBy(members: Member[], keyOf: (m: Member) => string, labelOf: (key: string) => string) {
  const buckets = new Map<string, Member[]>()
  for (const member of members) {
    const key = keyOf(member)
    const bucket = buckets.get(key)
    if (bucket) bucket.push(member)
    else buckets.set(key, [member])
  }
  return [...buckets.entries()].map(([id, groupMembers]) => ({
    id,
    label: labelOf(id),
    members: groupMembers,
  }))
}

export function mapBackendMemberList(members: BackendMember[]): Member[] {
  return members.map((m) => {
    const name = m.displayName || m.username || m.userId
    const role = (m.role || 'MEMBER').toUpperCase()
    return {
      id: m.userId,
      name,
      username: m.username ?? undefined,
      avatarUrl: m.avatarUrl ?? null,
      role,
      roleLabel: roleLabel(role),
      color: m.color ?? null,
      presence: m.status ? presenceFromStatus(m.status) : undefined,
      bot: false,
      fallback: initialsOf(name),
    }
  })
}

export function groupMembers(members: Member[]): MemberGroup[] {
  const hasPresence = members.some((member) => Boolean(member.presence))
  if (hasPresence) {
    const order = new Map(PRESENCE_ORDER.map((presence, index) => [presence, index]))
    return groupBy(
      members,
      (member) => member.presence ?? 'offline',
      (presence) => PRESENCE_LABELS[presence as Presence] ?? presence,
    )
      .filter((group) => group.members.length > 0)
      .sort((a, b) => (order.get(a.id as Presence) ?? 9) - (order.get(b.id as Presence) ?? 9))
  }

  const order = new Map(ROLE_ORDER.map((role, index) => [role, index]))
  return groupBy(
    members,
    (member) => member.role ?? 'MEMBER',
    (role) => roleLabel(role),
  ).sort((a, b) => (order.get(a.id) ?? 99) - (order.get(b.id) ?? 99))
}

export function mapBackendMembers(members: BackendMember[]): MemberGroup[] {
  return groupMembers(mapBackendMemberList(members))
}
