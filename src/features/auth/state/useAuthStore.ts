import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { authService } from '@/features/auth/services/auth.api'
import { TOKEN_STORAGE_KEY } from '@/services/api'
import type { LoginInput, RegisterInput, User } from '@/features/auth/types/auth.schema'

export const useAuthStore = defineStore('auth', () => {
  const user = ref<User | null>(null)
  const loading = ref(false)
  const initializing = ref(false)
  const initialized = ref(false)
  const error = ref('')
  let initPromise: Promise<void> | null = null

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

  async function init(): Promise<void> {
    if (initialized.value) return
    if (initPromise) return initPromise
    initPromise = (async () => {
      if (!localStorage.getItem(TOKEN_STORAGE_KEY)) {
        initialized.value = true
        return
      }
      initializing.value = true
      try {
        const res = await authService.me()
        if (res.success) user.value = res.body
        else clearSession()
      } finally {
        initializing.value = false
        initialized.value = true
      }
    })()
    return initPromise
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
    initialized.value = true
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
    initialized.value = true
    return true
  }

  async function logout() {
    await authService.logout()
    clearSession()
    initialized.value = true
  }

  function applyMe(updated: User) {
    user.value = updated
  }

  return {
    user,
    loading,
    initializing,
    initialized,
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
