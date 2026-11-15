<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import { ArrowLeft, Check, MailCheck, ShieldCheck, X } from '@lucide/vue'
import AuthLayout from '@/features/auth/components/AuthLayout.vue'
import PasswordResetStepper from '@/features/auth/components/PasswordResetStepper.vue'
import OtpCodeInput from '@/features/auth/components/OtpCodeInput.vue'
import Button from '@/shared/components/ui/Button.vue'
import Card from '@/shared/components/ui/Card.vue'
import FormField from '@/shared/components/ui/FormField.vue'
import Input from '@/shared/components/ui/Input.vue'
import PasswordInput from '@/shared/components/ui/PasswordInput.vue'
import { ROUTES } from '@/shared/constants/routes'
import {
  ForgotPasswordEmailSchema,
  NewPasswordSchema,
} from '@/features/auth/types/password.schema'
import { usePasswordResetStore } from '@/features/auth/state/usePasswordResetStore'

const store = usePasswordResetStore()
const router = useRouter()

const form = reactive({ email: '', code: '', password: '', confirm: '' })
const fieldErrors = ref<Record<string, string>>({})

const stepNumber = computed<1 | 2 | 3>(() => {
  if (store.step === 'email') return 1
  if (store.step === 'code') return 2
  return 3
})

const title = computed(() => {
  switch (store.step) {
    case 'email':
      return 'Recuperar senha'
    case 'code':
      return 'Digite o código'
    case 'password':
      return 'Definir nova senha'
    default:
      return 'Tudo certo!'
  }
})

const subtitle = computed(() => {
  switch (store.step) {
    case 'email':
      return 'Informe o e-mail da sua conta e enviaremos um código de 6 dígitos.'
    case 'code':
      return 'Confira sua caixa de entrada e também o spam.'
    case 'password':
      return 'Escolha uma senha nova. Ela encerra todas as sessões abertas.'
    default:
      return 'Sua conta está protegida de novo.'
  }
})
const passwordLongEnough = computed(() => form.password.length >= 8)
const passwordsMatch = computed(() => form.confirm.length > 0 && form.password === form.confirm)

onMounted(() => store.restart())

watch(
  () => store.step,
  () => {
    fieldErrors.value = {}
    store.clearError()
  },
)

let redirectTimer: ReturnType<typeof setTimeout> | undefined

watch(
  () => store.step,
  (step) => {
    clearTimeout(redirectTimer)
    if (step === 'done') {
      redirectTimer = setTimeout(() => router.push(ROUTES.login), 10_000)
    }
  },
)

onBeforeUnmount(() => clearTimeout(redirectTimer))

async function submitEmail() {
  fieldErrors.value = {}
  const parsed = ForgotPasswordEmailSchema.safeParse({ email: form.email })

  if (!parsed.success) {
    fieldErrors.value.email = parsed.error.issues[0]?.message ?? 'E-mail inválido'
    return
  }

  const ok = await store.requestCode(parsed.data.email)
  if (ok) form.code = ''
}

async function submitCode() {
  fieldErrors.value = {}

  if (!/^\d{6}$/.test(form.code)) {
    fieldErrors.value.code = 'Digite os 6 dígitos do código'
    return
  }

  await store.confirmCode(form.code)
}

async function resendCode() {
  const ok = await store.resendCode()
  if (ok) form.code = ''
}

async function submitPassword() {
  fieldErrors.value = {}
  const parsed = NewPasswordSchema.safeParse({ password: form.password })

  if (!parsed.success) {
    fieldErrors.value.password = parsed.error.issues[0]?.message ?? 'Senha inválida'
    return
  }

  if (form.password !== form.confirm) {
    fieldErrors.value.confirm = 'As senhas não coincidem'
    return
  }

  await store.resetPassword(parsed.data.password)
}

function backToEmail() {
  form.code = ''
  store.backToEmail()
}
</script>

<template>
  <AuthLayout :title="title" :subtitle="subtitle">
    <PasswordResetStepper v-if="store.step !== 'done'" :current="stepNumber" />

    <!-- 1. E-mail -->
    <Card v-if="store.step === 'email'" class="p-6">
      <form class="space-y-4" novalidate @submit.prevent="submitEmail">
        <FormField label="E-mail da conta" :error="fieldErrors.email">
          <Input
            v-model="form.email"
            type="email"
            placeholder="voce@exemplo.com"
            autocomplete="email"
            inputmode="email"
            :disabled="store.loading"
          />
        </FormField>

        <p v-if="store.error" class="text-destructive text-sm" role="alert">
          {{ store.error }}
          <span v-if="store.secondsToResend > 0" class="text-muted-foreground">
            ({{ store.secondsToResend }}s)
          </span>
        </p>

        <Button type="submit" class="w-full" :loading="store.loading">
          {{ store.loading ? 'Enviando...' : 'Enviar código' }}
        </Button>
      </form>

      <p class="text-muted-foreground mt-4 text-center text-sm">
        Lembrou a senha?
        <RouterLink :to="ROUTES.login" class="text-brand-text font-semibold hover:underline">
          Entrar
        </RouterLink>
      </p>
    </Card>

    <!-- 2. Código -->
    <Card v-else-if="store.step === 'code'" class="p-6">
      <form class="space-y-5" novalidate @submit.prevent="submitCode">
        <div class="flex items-start gap-3">
          <span
            class="bg-brand-soft text-brand-text flex h-9 w-9 shrink-0 items-center justify-center rounded-lg"
          >
            <MailCheck class="h-4 w-4" />
          </span>
          <p class="text-muted-foreground text-sm leading-relaxed">
            Enviamos um código para
            <strong class="text-foreground">{{ store.maskedEmail }}</strong>. Ele expira em 10
            minutos e só pode ser usado uma vez.
          </p>
        </div>

        <div class="space-y-2">
          <OtpCodeInput
            v-model="form.code"
            label="Código de 6 dígitos"
            :invalid="Boolean(fieldErrors.code)"
            :disabled="store.loading"
          />
          <p v-if="fieldErrors.code" class="text-destructive text-xs">{{ fieldErrors.code }}</p>
        </div>

        <p v-if="store.error" class="text-destructive text-sm" role="alert">{{ store.error }}</p>

        <Button type="submit" class="w-full" :loading="store.loading">
          {{ store.loading ? 'Verificando...' : 'Confirmar código' }}
        </Button>

        <div class="flex items-center justify-between gap-3 text-sm">
          <button
            type="button"
            class="text-muted-foreground hover:text-foreground focus-brand flex items-center gap-1.5 rounded-md transition-colors"
            @click="backToEmail"
          >
            <ArrowLeft class="h-3.5 w-3.5" />
            Trocar e-mail
          </button>
          <button
            type="button"
            class="text-brand-text focus-brand rounded-md font-semibold transition-opacity hover:underline disabled:cursor-not-allowed disabled:opacity-50 disabled:no-underline"
            :disabled="!store.canResend"
            @click="resendCode"
          >
            {{ store.canResend ? 'Reenviar código' : `Reenviar em ${store.secondsToResend}s` }}
          </button>
        </div>
      </form>
    </Card>

    <!-- 3. Nova senha -->
    <Card v-else-if="store.step === 'password'" class="p-6">
      <form class="space-y-4" novalidate @submit.prevent="submitPassword">
        <FormField label="Nova senha" :error="fieldErrors.password">
          <PasswordInput
            v-model="form.password"
            placeholder="Crie uma senha"
            name="new-password"
            autocomplete="new-password"
          />
          <p
            id="new-password-requirements"
            class="mt-1 flex items-center gap-1.5 text-xs"
            :class="passwordLongEnough ? 'text-presence-online' : 'text-muted-foreground'"
          >
            <Check v-if="passwordLongEnough" class="h-3.5 w-3.5" />
            <X v-else class="h-3.5 w-3.5" />
            Pelo menos 8 caracteres
          </p>
        </FormField>

        <FormField label="Confirmar senha" :error="fieldErrors.confirm">
          <PasswordInput
            v-model="form.confirm"
            placeholder="Repita a senha"
            name="confirm-password"
            autocomplete="new-password"
          />
          <p
            v-if="passwordsMatch"
            class="text-presence-online mt-1 flex items-center gap-1.5 text-xs"
          >
            <Check class="h-3.5 w-3.5" />
            As senhas coincidem
          </p>
        </FormField>

        <p v-if="store.error" class="text-destructive text-sm" role="alert">{{ store.error }}</p>

        <Button type="submit" class="w-full" :loading="store.loading">
          {{ store.loading ? 'Salvando...' : 'Redefinir senha' }}
        </Button>
      </form>
    </Card>

    <!-- 4. Concluído -->
    <Card v-else class="p-6 text-center">
      <div
        class="bg-brand-soft text-brand-text mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full"
      >
        <ShieldCheck class="h-6 w-6" />
      </div>
      <h2 class="text-lg font-semibold">Senha redefinida</h2>
      <p class="text-muted-foreground mt-2 text-sm">
        {{ store.notice }}
      </p>
      <p class="text-muted-foreground mt-1 text-xs">
        Por segurança, encerramos todas as sessões ativas da sua conta.
      </p>
      <Button class="mt-6 w-full" @click="router.push(ROUTES.login)">Ir para o login</Button>
    </Card>
  </AuthLayout>
</template>
