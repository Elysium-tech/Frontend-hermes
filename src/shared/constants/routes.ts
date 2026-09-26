export const ROUTES = {
  home: '/',
  server: (serverId = 'arcadium', channelId = 'midia') => `/servers/${serverId}/${channelId}`,
} as const
