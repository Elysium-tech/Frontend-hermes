import { api } from '@/services/api'
import type { ApiResponse } from '@/shared/types/api'
import type { AuthPayload, LoginInput, RegisterInput, User } from '@/features/auth/types/auth.schema'

export const authService = {
  async register(input: RegisterInput): Promise<ApiResponse<AuthPayload>> {
    const { data } = await api.post<ApiResponse<AuthPayload>>('/auth/register', input)
    return data
  },

  async login(input: LoginInput): Promise<ApiResponse<AuthPayload>> {
    const { data } = await api.post<ApiResponse<AuthPayload>>('/auth/login', input)
    return data
  },

  async logout(): Promise<ApiResponse<null>> {
    const { data } = await api.post<ApiResponse<null>>('/auth/logout')
    return data
  },

  async me(): Promise<ApiResponse<User>> {
    const { data } = await api.get<ApiResponse<User>>('/auth/me')
    return data
  },
}
