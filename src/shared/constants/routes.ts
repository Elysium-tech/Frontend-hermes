export const ROUTES = {
  home: '/',
  login: '/login',
  register: '/register',
  profileMe: '/profile/me',
  profile: (id: string) => `/profile/${id}`,
  server: (serverId = 'arcadium', channelId = 'midia') => `/servers/${serverId}/${channelId}`,
} as const
