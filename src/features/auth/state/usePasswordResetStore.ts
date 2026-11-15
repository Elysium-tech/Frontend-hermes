import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { useIntervalFn } from '@vueuse/core'
import { passwordService } from '@/features/auth/services/password.api'
import type { ApiResponse } from '@/shared/types/api'
import { RESEND_COOLDOWN_SECONDS } from '@/features/auth/types/password.schema'

export type PasswordResetStep = 'email' | 'code' | 'password' | 'done'

/**
 * Estado do fluxo de recuperação de senha.
 *
 * O passo atual fica aqui (e não na URL) de propósito: um deep link para a
 * tela de código sem ter pedido o código não teria como funcionar.
 */
export const usePasswordResetStore = defineStore('password-reset', () => {
  const step = ref<PasswordResetStep>('email')
  const email = ref('')
  const code = ref('')
  const loading = ref(false)
  const error = ref('')
  const notice = ref('')
  const secondsToResend = ref(0)

  const canResend = computed(() => secondsToResend.value === 0 && !loading.value)
  const maskedEmail = computed(() => maskEmail(email.value))

  const { pause, resume } = useIntervalFn(
    () => {
      secondsToResend.value = Math.max(0, secondsToResend.value - 1)
      if (secondsToResend.value === 0) pause()
    },
    1000,
    { immediate: false },
  )

  function startCooldown(seconds: number = RESEND_COOLDOWN_SECONDS) {
    secondsToResend.value = Math.max(1, Math.ceil(seconds))
    resume()
  }

  async function requestCode(value: string): Promise<boolean> {
    loading.value = true
    error.value = ''

    const res = await passwordService.forgot(value)
    loading.value = false

    if (!res.success) {
      // 429 traz quantos segundos faltam; respeitar evita insistir à toa.
      const retryAfter = readRetryAfter(res)
      if (retryAfter) startCooldown(retryAfter)
      error.value = res.message
      return false
    }

    email.value = value
    notice.value = res.body.message
    step.value = 'code'
    startCooldown()
    return true
  }

  async function resendCode(): Promise<boolean> {
    if (!canResend.value) return false
    return requestCode(email.value)
  }

  async function confirmCode(value: string): Promise<boolean> {
    loading.value = true
    error.value = ''

    const res = await passwordService.verifyCode(email.value, value)
    loading.value = false

    if (!res.success) {
      error.value = res.message
      return false
    }

    code.value = value
    step.value = 'password'
    return true
  }

  async function resetPassword(newPassword: string): Promise<boolean> {
    loading.value = true
    error.value = ''

    const res = await passwordService.reset({
      email: email.value,
      code: code.value,
      newPassword,
    })
    loading.value = false

    if (!res.success) {
      error.value = res.message
      return false
    }

    notice.value = res.body.message
    step.value = 'done'
    return true
  }

  /** Volta para o passo do e-mail (o código digitado é descartado). */
  function backToEmail() {
    step.value = 'email'
    error.value = ''
    notice.value = ''
    pause()
    secondsToResend.value = 0
  }

  /** Limpa tudo — chamado ao entrar na tela. */
  function restart() {
    step.value = 'email'
    email.value = ''
    code.value = ''
    error.value = ''
    notice.value = ''
    loading.value = false
    pause()
    secondsToResend.value = 0
  }

  function clearError() {
    error.value = ''
  }

  return {
    step,
    email,
    code,
    loading,
    error,
    notice,
    secondsToResend,
    canResend,
    maskedEmail,
    requestCode,
    resendCode,
    confirmCode,
    resetPassword,
    backToEmail,
    restart,
    clearError,
  }
})

function readRetryAfter(res: ApiResponse<unknown>): number | undefined {
  if (res.success) return undefined
  const details = res.error.details
  if (typeof details !== 'object' || details === null) return undefined

  const value = (details as { retryAfterSeconds?: unknown }).retryAfterSeconds
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined
}

/** `ana.souza@exemplo.com` → `an•••@exemplo.com` (confirma o destino sem expor). */
function maskEmail(value: string): string {
  const [local, domain] = value.split('@')
  if (!local || !domain) return value

  const visible = local.slice(0, Math.min(2, local.length))
  const hidden = Math.min(3, Math.max(1, local.length - visible.length))
  return `${visible}${'•'.repeat(hidden)}@${domain}`
}
