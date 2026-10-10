import { api } from '@/services/api'
import type { ApiResponse } from '@/shared/types/api'
import type { ChannelMembersBody } from '@/features/members/types/member.schema'

export const membersApi = {
  async listByChannel(channelId: string): Promise<ApiResponse<ChannelMembersBody>> {
    const { data } = await api.get<ApiResponse<ChannelMembersBody>>(
      `/channels/${encodeURIComponent(channelId)}/members`,
    )
    return data
  },
}
