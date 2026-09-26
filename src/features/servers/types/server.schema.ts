import { z } from 'zod'

export const ChannelSchema = z.object({
  id: z.string(),
  name: z.string(),
  icon: z.string().optional().default('hash'),
  topic: z.string().optional(),
  unread: z.boolean().optional().default(false),
})

export const ChannelGroupSchema = z.object({
  id: z.string(),
  label: z.string(),
  channels: z.array(ChannelSchema),
})

export const GuildSchema = z.object({
  id: z.string(),
  name: z.string(),
  short: z.string(),
  active: z.boolean().optional().default(false),
})

export const ServerSchema = z.object({
  id: z.string(),
  name: z.string(),
  groups: z.array(ChannelGroupSchema),
})

export type Channel = z.infer<typeof ChannelSchema>
export type ChannelGroup = z.infer<typeof ChannelGroupSchema>
export type Guild = z.infer<typeof GuildSchema>
export type Server = z.infer<typeof ServerSchema>
