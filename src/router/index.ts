import { createRouter, createWebHistory } from 'vue-router'
import { routes } from './routes'
import { useAuthStore } from '@/features/auth/state/useAuthStore'
import { TOKEN_STORAGE_KEY } from '@/services/api'

export const router = createRouter({
  history: createWebHistory(),
  routes,
})

router.beforeEach(async (to) => {
  const auth = useAuthStore()
  const requiresAuth = to.matched.some((r) => r.meta.requiresAuth)
  const guestOnly = to.matched.some((r) => r.meta.guestOnly)

  // Se a sessão ainda não foi resolvida e há token salvo, aguarda o /me
  // antes de decidir. Sem token, segue direto (login para protegidas).
  if (!auth.initialized && localStorage.getItem(TOKEN_STORAGE_KEY)) {
    await auth.init()
  }

  if (requiresAuth && !auth.isAuthenticated) {
    return { path: '/login', query: { next: to.fullPath } }
  }
  if (guestOnly && auth.isAuthenticated) {
    const next = typeof to.query.next === 'string' ? to.query.next : '/servers'
    return { path: next }
  }
  return true
})
