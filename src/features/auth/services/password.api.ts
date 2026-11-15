import { api } from '@/services/api'
import type { ApiResponse } from '@/shared/types/api'
import type {
  ForgotPasswordAck,
  ResetPasswordAck,
  VerifyResetCodeAck,
} from '@/features/auth/types/password.schema'

export const passwordService = {
  async forgot(email: string): Promise<ApiResponse<ForgotPasswordAck>> {
    const { data } = await api.post<ApiResponse<ForgotPasswordAck>>('/auth/password/forgot', {
      email,
    })
    return data
  },

  async verifyCode(email: string, code: string): Promise<ApiResponse<VerifyResetCodeAck>> {
    const { data } = await api.post<ApiResponse<VerifyResetCodeAck>>('/auth/password/verify-code', {
      email,
      code,
    })
    return data
  },

  async reset(input: {
    email: string
    code: string
    newPassword: string
  }): Promise<ApiResponse<ResetPasswordAck>> {
    const { data } = await api.post<ApiResponse<ResetPasswordAck>>(
      '/auth/password/reset',
      input,
    )
    return data
  },
}
