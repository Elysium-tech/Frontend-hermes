import type { RouteRecordRaw } from 'vue-router'

export const workspaceRoutes: RouteRecordRaw[] = [
  {
    path: '/servers',
    name: 'servers',
    component: () => import('./views/ServerView.vue'),
    meta: { requiresAuth: true },
  },
  {
    path: '/servers/:serverSlug/:channelId?',
    name: 'server',
    component: () => import('./views/ServerView.vue'),
    props: true,
    meta: { requiresAuth: true },
  },
]
