<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { Check, X } from '@lucide/vue'
import AuthLayout from '@/features/auth/components/AuthLayout.vue'
import Button from '@/shared/components/ui/Button.vue'
import Card from '@/shared/components/ui/Card.vue'
import FormField from '@/shared/components/ui/FormField.vue'
import Input from '@/shared/components/ui/Input.vue'
import PasswordInput from '@/shared/components/ui/PasswordInput.vue'
import { RegisterSchema } from '@/features/auth/types/auth.schema'
import { useAuthStore } from '@/features/auth/state/useAuthStore'

const router = useRouter()
const route = useRoute()
const auth = useAuthStore()

const form = reactive({ email: '', username: '', displayName: '', password: '' })
const fieldErrors = ref<Record<string, string>>({})

const passwordLongEnough = computed(() => form.password.length >= 8)

async function submit() {
  fieldErrors.value = {}
  const parsed = RegisterSchema.safeParse(form)
  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? '')
      if (key && !fieldErrors.value[key]) fieldErrors.value[key] = issue.message
    }
    return
  }
  const ok = await auth.register(parsed.data)
  if (ok) {
    const next = typeof route.query.next === 'string' ? route.query.next : '/servers'
    router.push(next)
  }
}
</script>

<template>
  <AuthLayout title="Criar sua conta" subtitle="Leva menos de um minuto para começar.">
    <Card class="p-6">
      <form class="space-y-4" @submit.prevent="submit">
        <FormField label="Nome de exibição" :error="fieldErrors.displayName">
          <Input
            v-model="form.displayName"
            placeholder="Como quer ser chamado?"
            autocomplete="name"
          />
        </FormField>
        <FormField
          label="Nome de usuário"
          :error="fieldErrors.username"
          hint="Letras, números e underscore. É como as pessoas vão te encontrar."
        >
          <Input
            v-model="form.username"
            placeholder="seu_usuario"
            autocomplete="username"
            :maxlength="30"
          />
        </FormField>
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
          <PasswordInput
            v-model="form.password"
            placeholder="Crie uma senha"
            name="password"
            autocomplete="new-password"
            aria-describedby="password-requirements"
          />
          <p
            id="password-requirements"
            class="mt-1 flex items-center gap-1.5 text-xs"
            :class="passwordLongEnough ? 'text-presence-online' : 'text-muted-foreground'"
          >
            <Check v-if="passwordLongEnough" class="h-3.5 w-3.5" />
            <X v-else class="h-3.5 w-3.5" />
            Pelo menos 8 caracteres
          </p>
        </FormField>
        <p v-if="auth.error" class="text-destructive text-sm">{{ auth.error }}</p>
        <Button type="submit" class="w-full" :loading="auth.loading">
          {{ auth.loading ? 'Criando...' : 'Criar conta' }}
        </Button>
      </form>
      <p class="text-muted-foreground mt-4 text-center text-sm">
        Já tem conta?
        <RouterLink to="/login" class="text-brand-text font-semibold hover:underline">
          Entrar
        </RouterLink>
      </p>
    </Card>
  </AuthLayout>
</template>
