export const ROUTES = {
  home: '/',
  login: '/login',
  register: '/register',
  profileMe: '/profile/me',
  profile: (id: string) => `/profile/${id}`,
  server: (serverId?: string, channelId?: string) =>
    !serverId ? '/servers' : channelId ? `/servers/${serverId}/${channelId}` : `/servers/${serverId}`,
} as const
