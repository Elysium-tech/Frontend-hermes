import { api } from '@/services/api'
import type { ApiResponse } from '@/shared/types/api'
import type {
  AssignableRole,
  BackendMember,
  ChannelMembersBody,
} from '@/features/members/types/member.schema'

export interface UpdateMemberRoleBody {
  guildId: string
  userId: string
  role: AssignableRole
  previousRole: string
}

export interface TransferOwnershipBody {
  guildId: string
  previousOwnerId: string
  newOwnerId: string
  previousOwnerRole: 'ADMIN'
  newOwnerRole: 'OWNER'
}

export interface RemoveMemberBody {
  guildId: string
  userId: string
  role: string
}

export const membersApi = {
  async listByChannel(channelId: string): Promise<ApiResponse<ChannelMembersBody>> {
    const { data } = await api.get<ApiResponse<ChannelMembersBody>>(
      `/channels/${encodeURIComponent(channelId)}/members`,
    )
    return data
  },

  async listByGuild(guildId: string): Promise<ApiResponse<{ members: BackendMember[] }>> {
    const { data } = await api.get<ApiResponse<{ members: BackendMember[] }>>(
      `/guilds/${encodeURIComponent(guildId)}/members`,
    )
    return data
  },

  async updateRole(
    guildId: string,
    userId: string,
    role: AssignableRole,
  ): Promise<ApiResponse<UpdateMemberRoleBody>> {
    const { data } = await api.patch<ApiResponse<UpdateMemberRoleBody>>(
      `/guilds/${encodeURIComponent(guildId)}/members/${encodeURIComponent(userId)}`,
      { role },
    )
    return data
  },

  async removeMember(guildId: string, userId: string): Promise<ApiResponse<RemoveMemberBody>> {
    const { data } = await api.delete<ApiResponse<RemoveMemberBody>>(
      `/guilds/${encodeURIComponent(guildId)}/members/${encodeURIComponent(userId)}`,
    )
    return data
  },

  async transferOwnership(
    guildId: string,
    userId: string,
  ): Promise<ApiResponse<TransferOwnershipBody>> {
    const { data } = await api.patch<ApiResponse<TransferOwnershipBody>>(
      `/guilds/${encodeURIComponent(guildId)}/owner`,
      { userId },
    )
    return data
  },
}
