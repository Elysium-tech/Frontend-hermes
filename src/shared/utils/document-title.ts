const APP_TITLE = 'Hermes'
export const DEFAULT_DOCUMENT_TITLE = 'Hermes: onde sua comunidade vive'

export function formatDocumentTitle(input: {
  unreadCount?: number
  channelName?: string
  guildName?: string
}): string {
  const count = Math.max(0, Math.floor(input.unreadCount ?? 0))
  const prefix = count > 0 ? `(${count > 99 ? '99+' : count}) ` : ''
  const parts = [APP_TITLE]
  const channel = input.channelName?.trim()
  const guild = input.guildName?.trim()
  if (channel) parts.push(channel)
  if (guild) parts.push(guild)
  return `${prefix}${parts.join(' | ')}`
}
