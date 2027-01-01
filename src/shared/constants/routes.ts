export const ROUTES = {
  home: '/',
  login: '/login',
  register: '/register',
  forgotPassword: '/forgot-password',
  profileMe: '/profile/me',
  profile: (id: string) => `/profile/${id}`,
  server: (serverSlug?: string, channelId?: string) =>
    !serverSlug ? '/servers' : channelId ? `/servers/${serverSlug}/${channelId}` : `/servers/${serverSlug}`,
} as const
