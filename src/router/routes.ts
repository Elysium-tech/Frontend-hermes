import type { RouteRecordRaw } from 'vue-router'
import { landingRoutes } from '@/features/landing/routes'
import { workspaceRoutes } from '@/features/workspace/routes'
import { authRoutes } from '@/features/auth/routes'
import { profileRoutes } from '@/features/profile/routes'
import { inviteRoutes } from '@/features/invites/routes'
import { callRoutes } from '@/features/calls/routes'

export const routes: RouteRecordRaw[] = [
  ...landingRoutes,
  ...authRoutes,
  ...profileRoutes,
  ...inviteRoutes,
  ...callRoutes,
  ...workspaceRoutes,
  { path: '/:pathMatch(.*)*', redirect: '/' },
]
