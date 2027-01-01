import { api } from '@/services/api'
import type { ApiResponse } from '@/shared/types/api'

export interface InviteCreateInput {
  expiresInHours?: number
  maxUses?: number
}

export interface InviteCreated {
  token: string
  expiresAt: string | null
  guildSlug?: string
}

export interface InvitePreview {
  id: string
  slug: string
  name: string
  description: string | null
  iconUrl: string | null
  memberCount: number
  expiresAt?: string | null
}

export interface InviteAccept {
  guildId: string
  guildSlug: string
  firstChannelId: string
}

export const inviteApi = {
  async create(guildId: string, input: InviteCreateInput = {}): Promise<ApiResponse<InviteCreated>> {
    const { data } = await api.post<ApiResponse<InviteCreated>>(
      `/guilds/${encodeURIComponent(guildId)}/invites`,
      input,
    )
    return data
  },

  async preview(token: string): Promise<ApiResponse<InvitePreview>> {
    const { data } = await api.get<ApiResponse<InvitePreview>>(
      `/invites/${encodeURIComponent(token)}`,
    )
    return data
  },

  async accept(token: string): Promise<ApiResponse<InviteAccept>> {
    const { data } = await api.post<ApiResponse<InviteAccept>>(
      `/invites/${encodeURIComponent(token)}/accept`,
    )
    return data
  },
}
