<script setup lang="ts">
import { reactive, ref } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import AuthLayout from '@/features/auth/components/AuthLayout.vue'
import Button from '@/shared/components/ui/Button.vue'
import Card from '@/shared/components/ui/Card.vue'
import FormField from '@/shared/components/ui/FormField.vue'
import Input from '@/shared/components/ui/Input.vue'
import PasswordInput from '@/shared/components/ui/PasswordInput.vue'
import { LoginSchema } from '@/features/auth/types/auth.schema'
import { useAuthStore } from '@/features/auth/state/useAuthStore'
import { ROUTES } from '@/shared/constants/routes'

const router = useRouter()
const route = useRoute()
const auth = useAuthStore()

const form = reactive({ email: '', password: '' })
const fieldErrors = ref<{ email?: string; password?: string }>({})

async function submit() {
  fieldErrors.value = {}
  const parsed = LoginSchema.safeParse(form)
  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      const key = issue.path[0] as 'email' | 'password' | undefined
      if (key && !fieldErrors.value[key]) fieldErrors.value[key] = issue.message
    }
    return
  }
  const ok = await auth.login(parsed.data)
  if (ok) {
    const next = typeof route.query.next === 'string' ? route.query.next : '/servers'
    router.push(next)
  }
}
</script>

<template>
  <AuthLayout title="Entrar no Hermes" subtitle="Use sua conta para voltar aos seus servidores.">
    <Card class="p-6">
      <form class="space-y-4" @submit.prevent="submit">
        <FormField label="E-mail" :error="fieldErrors.email">
          <Input
            v-model="form.email"
            type="email"
            placeholder="voce@exemplo.com"
            autocomplete="email"
            inputmode="email"
          />
        </FormField>
        <FormField label="Senha" :error="fieldErrors.password">
          <template #action>
            <RouterLink
              :to="ROUTES.forgotPassword"
              class="text-brand-text focus-brand rounded-sm text-xs font-semibold hover:underline"
            >
              Esqueci minha senha
            </RouterLink>
          </template>
          <PasswordInput
            v-model="form.password"
            placeholder="Sua senha"
            name="password"
            autocomplete="current-password"
          />
        </FormField>
        <p v-if="auth.error" class="text-destructive text-sm">{{ auth.error }}</p>
        <Button type="submit" class="w-full" :loading="auth.loading">
          {{ auth.loading ? 'Entrando...' : 'Entrar' }}
        </Button>
      </form>
      <p class="text-muted-foreground mt-4 text-center text-sm">
        Não tem conta?
        <RouterLink to="/register" class="text-brand-text font-semibold hover:underline">
          Criar conta
        </RouterLink>
      </p>
    </Card>
  </AuthLayout>
</template>
