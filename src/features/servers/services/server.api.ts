import { api } from '@/services/api'
import type { ApiResponse } from '@/shared/types/api'
import type {
  BackendChannel,
  BackendGuild,
  CreateChannelInput,
  CreateGuildInput,
} from '@/features/servers/types/server.schema'

export const serverApi = {
  async listGuilds(): Promise<ApiResponse<BackendGuild[]>> {
    const { data } = await api.get<ApiResponse<BackendGuild[]>>('/guilds')
    return data
  },

  async createGuild(input: CreateGuildInput): Promise<ApiResponse<BackendGuild>> {
    const { data } = await api.post<ApiResponse<BackendGuild>>('/guilds', input)
    return data
  },

  async createChannel(
    guildId: string,
    input: CreateChannelInput,
  ): Promise<ApiResponse<BackendChannel>> {
    const { data } = await api.post<ApiResponse<BackendChannel>>('/channels', {
      guildId,
      ...input,
      topic: input.topic || undefined,
    })
    return data
  },

  async updateGuild(
    guildId: string,
    input: { name: string; description?: string },
  ): Promise<ApiResponse<BackendGuild>> {
    const { data } = await api.patch<ApiResponse<BackendGuild>>(`/guilds/${guildId}`, input)
    return data
  },

  async deleteGuild(guildId: string): Promise<ApiResponse<{ id: string }>> {
    const { data } = await api.delete<ApiResponse<{ id: string }>>(`/guilds/${guildId}`)
    return data
  },

  async updateChannel(
    channelId: string,
    input: { name: string; topic?: string },
  ): Promise<ApiResponse<BackendChannel>> {
    const { data } = await api.patch<ApiResponse<BackendChannel>>(`/channels/${channelId}`, input)
    return data
  },

  async markChannelRead(
    channelId: string,
    lastReadMessageId?: string,
  ): Promise<ApiResponse<{ channelId: string; unreadCount: number; mentionCount: number }>> {
    const { data } = await api.post<
      ApiResponse<{ channelId: string; unreadCount: number; mentionCount: number }>
    >(`/channels/${encodeURIComponent(channelId)}/read`, {
      ...(lastReadMessageId ? { lastReadMessageId } : {}),
    })
    return data
  },

  async deleteChannel(channelId: string): Promise<ApiResponse<{ id: string; guildId: string }>> {
    const { data } = await api.delete<ApiResponse<{ id: string; guildId: string }>>(
      `/channels/${channelId}`,
    )
    return data
  },
}
