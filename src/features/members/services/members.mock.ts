import { mockDelay } from '@/services/api'
import type { MemberGroup } from '@/features/members/types/member.schema'

export const mockMemberGroups: MemberGroup[] = [
  {
    id: 'online',
    label: 'Disponível',
    members: [
      {
        id: 'o1',
        name: 'Aline Ciriaco',
        role: 'OWNER',
        roleLabel: 'Dono',
        presence: 'online',
        bot: false,
        fallback: 'AC',
      },
      {
        id: 'o2',
        name: 'Cafezito',
        role: 'MEMBER',
        roleLabel: 'Membro',
        presence: 'online',
        bot: false,
        fallback: 'CA',
      },
    ],
  },
  {
    id: 'offline',
    label: 'Offline',
    members: [
      {
        id: 'o3',
        name: 'João',
        role: 'ADMIN',
        roleLabel: 'Administrador',
        presence: 'offline',
        bot: false,
        fallback: 'JO',
      },
      {
        id: 'o4',
        name: 'madmay',
        role: 'MEMBER',
        roleLabel: 'Membro',
        presence: 'offline',
        bot: false,
        fallback: 'MA',
      },
    ],
  },
]

export const memberService = {
  listMembers(_serverId: string) {
    return mockDelay(mockMemberGroups)
  },
}
