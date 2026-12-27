import { api } from '@/services/api'
import type { ApiResponse } from '@/shared/types/api'
import type { User } from '@/features/auth/types/auth.schema'
import type { UpdateProfileInput } from '@/features/profile/types/profile.schema'

export interface PublicProfile {
  id: string
  username: string
  displayName: string
  avatarUrl: string | null
  nameColor: string | null
  bio: string | null
  status: string
  createdAt: string
}

export const profileService = {
  async get(identifier: string): Promise<ApiResponse<PublicProfile>> {
    const { data } = await api.get<ApiResponse<PublicProfile>>(`/profile/${encodeURIComponent(identifier)}`)
    return data
  },

  async updateMe(input: UpdateProfileInput): Promise<ApiResponse<User>> {
    const { data } = await api.patch<ApiResponse<User>>('/profile/me', input)
    return data
  },
}
