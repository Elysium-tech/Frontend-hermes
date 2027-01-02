import { z } from 'zod'

const AVATAR_IMAGE_PATH_PATTERN = /^\/media\/image\/[a-f0-9-]{36}\.(jpg|png|gif|webp)$/

export const UpdateProfileSchema = z.object({
  displayName: z
    .string()
    .min(2, 'Nome deve ter no mínimo 2 caracteres')
    .max(50, 'Nome deve ter no máximo 50 caracteres')
    .optional()
    .or(z.literal('')),
  bio: z.string().max(300, 'Bio deve ter no máximo 300 caracteres').nullable().optional(),
  avatarUrl: z
    .string()
    .refine(
      (value) => value === '' || AVATAR_IMAGE_PATH_PATTERN.test(value),
      'Avatar inválido. Envie um arquivo de imagem.',
    )
    .nullable()
    .optional()
    .or(z.literal('')),
  nameColor: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/, 'Use uma cor válida (#RRGGBB)')
    .nullable()
    .optional()
    .or(z.literal('')),
  status: z.enum(['ONLINE', 'OFFLINE', 'IDLE', 'DO_NOT_DISTURB']).optional(),
})

export type UpdateProfileInput = z.infer<typeof UpdateProfileSchema>

export const STATUS_OPTIONS = [
  {
    value: 'ONLINE',
    label: 'Online',
    description: 'Disponível e recebendo notificações',
  },
  {
    value: 'IDLE',
    label: 'Ausente',
    description: 'Mostra que você está longe do teclado',
  },
  {
    value: 'DO_NOT_DISTURB',
    label: 'Não perturbar',
    description: 'Silencia sons e notificações de mensagens',
  },
  {
    value: 'OFFLINE',
    label: 'Offline',
    description: 'Aparece indisponível para os outros',
  },
] as const

export type BackendStatus = (typeof STATUS_OPTIONS)[number]['value']
export type AvatarStatus = 'online' | 'idle' | 'dnd' | 'offline' | 'invisible'

export function backendStatusToAvatar(status?: string | null): AvatarStatus {
  switch (status) {
    case 'ONLINE':
      return 'online'
    case 'IDLE':
      return 'idle'
    case 'DO_NOT_DISTURB':
      return 'dnd'
    case 'OFFLINE':
      return 'offline'
    default:
      return 'offline'
  }
}

export function backendStatusLabel(status?: string | null): string {
  return STATUS_OPTIONS.find((o) => o.value === status)?.label ?? 'Offline'
}
