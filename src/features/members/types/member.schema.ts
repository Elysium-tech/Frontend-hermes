import { z } from 'zod'

export const MemberSchema = z.object({
  id: z.string(),
  name: z.string(),
  status: z.string().optional(),
  bot: z.boolean().default(false),
  isDev: z.boolean().default(false),
  online: z.boolean().default(true),
  fallback: z.string().default('??'),
})

export const MemberGroupSchema = z.object({
  id: z.string(),
  label: z.string(),
  members: z.array(MemberSchema),
})

export type Member = z.infer<typeof MemberSchema>
export type MemberGroup = z.infer<typeof MemberGroupSchema>
