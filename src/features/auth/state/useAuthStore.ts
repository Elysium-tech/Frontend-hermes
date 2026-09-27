import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { authService } from '@/features/auth/services/auth.api'
import { TOKEN_STORAGE_KEY } from '@/services/api'
import type { LoginInput, RegisterInput, User } from '@/features/auth/types/auth.schema'

export const useAuthStore = defineStore('auth', () => {
  const user = ref<User | null>(null)
  const loading = ref(false)
  const initializing = ref(false)
  const error = ref('')

  const isAuthenticated = computed(() => user.value !== null)
  const displayName = computed(() => user.value?.displayName ?? '')
  const initials = computed(() => {
    const name = user.value?.displayName ?? user.value?.username ?? '?'
    return name.slice(0, 2).toUpperCase()
  })

  function setSession(payload: { user: User; token: string }) {
    user.value = payload.user
    localStorage.setItem(TOKEN_STORAGE_KEY, payload.token)
  }

  function clearSession() {
    user.value = null
    localStorage.removeItem(TOKEN_STORAGE_KEY)
  }

  async function init() {
    if (!localStorage.getItem(TOKEN_STORAGE_KEY)) return
    initializing.value = true
    const res = await authService.me()
    if (res.success) user.value = res.body
    else clearSession()
    initializing.value = false
  }

  async function login(input: LoginInput): Promise<boolean> {
    loading.value = true
    error.value = ''
    const res = await authService.login(input)
    loading.value = false
    if (!res.success) {
      error.value = res.message
      return false
    }
    setSession(res.body)
    return true
  }

  async function register(input: RegisterInput): Promise<boolean> {
    loading.value = true
    error.value = ''
    const res = await authService.register(input)
    loading.value = false
    if (!res.success) {
      error.value = res.message
      return false
    }
    setSession(res.body)
    return true
  }

  async function logout() {
    await authService.logout()
    clearSession()
  }

  function applyMe(updated: User) {
    user.value = updated
  }

  return {
    user,
    loading,
    initializing,
    error,
    isAuthenticated,
    displayName,
    initials,
    init,
    login,
    register,
    logout,
    applyMe,
    clearSession,
  }
})
