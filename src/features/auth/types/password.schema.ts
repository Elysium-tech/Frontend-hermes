import { z } from 'zod'

export const ForgotPasswordEmailSchema = z.object({
  email: z.string().trim().toLowerCase().email('E-mail inválido'),
})

export const ResetCodeSchema = z.object({
  code: z.string().regex(/^\d{6}$/, 'Digite os 6 dígitos do código'),
})

export const NewPasswordSchema = z.object({
  password: z.string().min(8, 'Senha deve ter no mínimo 8 caracteres'),
})

export type ForgotPasswordEmailInput = z.infer<typeof ForgotPasswordEmailSchema>
export type ResetCodeInput = z.infer<typeof ResetCodeSchema>
export type NewPasswordInput = z.infer<typeof NewPasswordSchema>

export interface ForgotPasswordAck {
  message: string
}

export interface VerifyResetCodeAck {
  valid: true
}

export interface ResetPasswordAck {
  message: string
}

/** Segundos que o backend exige entre dois envios de código. */
export const RESEND_COOLDOWN_SECONDS = 60
