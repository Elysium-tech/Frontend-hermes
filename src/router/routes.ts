import type { RouteRecordRaw } from 'vue-router'
import { landingRoutes } from '@/features/landing/routes'
import { workspaceRoutes } from '@/features/workspace/routes'

export const routes: RouteRecordRaw[] = [
  ...landingRoutes,
  ...workspaceRoutes,
  { path: '/:pathMatch(.*)*', redirect: '/' },
]
