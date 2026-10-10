import type { RouteRecordRaw } from 'vue-router'

export const inviteRoutes: RouteRecordRaw[] = [
  {
    path: '/invite/:token',
    name: 'invite',
    component: () => import('./views/InviteView.vue'),
    props: true,
  },
]
