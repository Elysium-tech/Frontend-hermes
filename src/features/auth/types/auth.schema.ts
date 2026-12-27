import { z } from 'zod'

export const RegisterSchema = z.object({
  email: z.string().email('E-mail inválido'),
  username: z
    .string()
    .min(3, 'Username deve ter no mínimo 3 caracteres')
    .max(30, 'Username deve ter no máximo 30 caracteres')
    .regex(/^[a-zA-Z0-9_]+$/, 'Username deve conter apenas letras, números e underscores'),
  displayName: z
    .string()
    .min(2, 'Nome deve ter no mínimo 2 caracteres')
    .max(50, 'Nome deve ter no máximo 50 caracteres'),
  password: z.string().min(8, 'Senha deve ter no mínimo 8 caracteres'),
})

export const LoginSchema = z.object({
  email: z.string().email('E-mail inválido'),
  password: z.string().min(1, 'Senha é obrigatória'),
})

export const UserStatusSchema = z.enum(['ONLINE', 'OFFLINE', 'IDLE', 'DO_NOT_DISTURB'])

export const UserSchema = z.object({
  id: z.string(),
  email: z.string(),
  username: z.string(),
  displayName: z.string(),
  avatarUrl: z.string().nullable().optional(),
  nameColor: z.string().nullable().optional(),
  bio: z.string().nullable().optional(),
  status: z.string(),
  createdAt: z.string().or(z.date()),
  updatedAt: z.string().or(z.date()).optional(),
})

export type RegisterInput = z.infer<typeof RegisterSchema>
export type LoginInput = z.infer<typeof LoginSchema>
export type User = z.infer<typeof UserSchema>
export type UserStatus = z.infer<typeof UserStatusSchema>

export interface AuthPayload {
  user: User
  token: string
}
