import type { RouteRecordRaw } from 'vue-router'

export const workspaceRoutes: RouteRecordRaw[] = [
  {
    path: '/servers/:serverId/:channelId?',
    name: 'server',
    component: () => import('./views/ServerView.vue'),
    props: true,
    meta: { requiresAuth: true },
  },
]
