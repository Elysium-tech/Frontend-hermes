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
}
