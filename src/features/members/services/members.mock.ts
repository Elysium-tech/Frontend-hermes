import { mockDelay } from '@/services/api'
import type { MemberGroup } from '@/features/members/types/member.schema'

export const mockMemberGroups: MemberGroup[] = [
  {
    id: 'bots',
    label: 'Botzin — 9',
    members: [
      { id: 'b1', name: 'Apollo', status: 'apollo.fyi | /event', bot: true, online: true, fallback: 'AP', isDev: false },
      { id: 'b2', name: 'Carl-bot', status: '/help | carl.gg', bot: true, online: true, fallback: 'CA', isDev: false },
      { id: 'b3', name: 'FlaviBot', status: 'v6.0.47', bot: true, online: true, fallback: 'FL', isDev: false },
      { id: 'b4', name: 'FlaviBot 2', status: 'v6.0.47', bot: true, online: true, fallback: 'F2', isDev: false },
      { id: 'b5', name: 'Loritta', status: 'Ganhe SONHOS no server de...', bot: true, online: true, fallback: 'LO', isDev: false },
      { id: 'b6', name: 'NQN', status: '1200000 servers and 11000000 me', bot: true, online: true, fallback: 'NQ', isDev: false },
      { id: 'b7', name: 'reminder-bot', status: 'for /remind', bot: true, online: true, fallback: 'RE', isDev: false },
      { id: 'b8', name: 'Task Manager', status: '', bot: true, online: true, fallback: 'TA', isDev: false },
      { id: 'b9', name: 'Xenon', status: 'xenon.bot', bot: true, online: true, fallback: 'XE', isDev: false },
    ],
  },
  {
    id: 'offline',
    label: 'Offline — 10',
    members: [
      { id: 'o1', name: 'Aline Ciriaco', bot: false, isDev: false, online: false, fallback: 'AC' },
      { id: 'o2', name: 'Cafezito', bot: false, isDev: false, online: false, fallback: 'CA' },
      { id: 'o3', name: 'João', bot: false, online: false, isDev: true, fallback: 'JO' },
      { id: 'o4', name: 'madmay', bot: false, isDev: false, online: false, fallback: 'MA' },
    ],
  },
]

export const memberService = {
  listMembers(_serverId: string) {
    return mockDelay(mockMemberGroups)
  },
}
