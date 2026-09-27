import type { RouteRecordRaw } from 'vue-router'

export const profileRoutes: RouteRecordRaw[] = [
  {
    path: '/profile/me',
    name: 'profile-me',
    component: () => import('./views/ProfileView.vue'),
    props: { id: 'me' },
    meta: { requiresAuth: true },
  },
  {
    path: '/profile/:id',
    name: 'profile',
    component: () => import('./views/ProfileView.vue'),
    props: true,
    meta: { requiresAuth: true },
  },
]
