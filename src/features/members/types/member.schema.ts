import { z } from 'zod'

export const MemberSchema = z.object({
  id: z.string(),
  name: z.string(),
  status: z.string().optional(),
  bot: z.boolean().default(false),
  isDev: z.boolean().default(false),
  online: z.boolean().default(true),
  fallback: z.string().default('??'),
})

export const MemberGroupSchema = z.object({
  id: z.string(),
  label: z.string(),
  members: z.array(MemberSchema),
})

export type Member = z.infer<typeof MemberSchema>
export type MemberGroup = z.infer<typeof MemberGroupSchema>

// Contrato real do backend: GET /channels/:id/members.
export interface BackendMember {
  userId: string
  role: string
  displayName?: string | null
  username?: string | null
}

export interface ChannelMembersBody {
  members: BackendMember[]
}

function initialsOf(name: string): string {
  const clean = name.trim()
  return (clean.slice(0, 2) || '??').toUpperCase()
}

export function mapBackendMembers(members: BackendMember[]): MemberGroup[] {
  const order: string[] = []
  const buckets = new Map<string, MemberGroup>()
  for (const m of members) {
    const role = m.role || 'MEMBER'
    if (!buckets.has(role)) {
      order.push(role)
      buckets.set(role, { id: role, label: role, members: [] })
    }
    const name = m.displayName || m.username || m.userId
    buckets.get(role)?.members.push({
      id: m.userId,
      name,
      status: role,
      bot: false,
      isDev: role === 'OWNER' || role === 'ADMIN',
      online: true,
      fallback: initialsOf(name),
    })
  }
  return order.map((r) => buckets.get(r)).filter((g): g is MemberGroup => g !== undefined)
}
