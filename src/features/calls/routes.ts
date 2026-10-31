import type { RouteRecordRaw } from 'vue-router'

export const callRoutes: RouteRecordRaw[] = [
  {
    path: '/calls/:guildId/:channelId',
    name: 'call',
    component: () => import('./views/MeetingView.vue'),
    props: true,
    meta: { requiresAuth: true },
  },
]
