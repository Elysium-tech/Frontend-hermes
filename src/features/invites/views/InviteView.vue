<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import Button from '@/shared/components/ui/Button.vue'
import Card from '@/shared/components/ui/Card.vue'
import { inviteApi, type InvitePreview } from '@/features/invites/services/invite.api'
import { useAuthStore } from '@/features/auth/state/useAuthStore'

const props = defineProps<{ token: string }>()

const router = useRouter()
const auth = useAuthStore()

const preview = ref<InvitePreview | null>(null)
const loading = ref(true)
const accepting = ref(false)
const error = ref('')

function friendlyPreviewError(status?: number, fallback?: string): string {
  if (status === 404) return 'Convite não encontrado. Confira o link com quem te enviou.'
  if (status === 410) return 'Este convite expirou ou já atingiu o limite de usos.'
  return fallback ?? 'Não foi possível carregar o convite. Tente de novo.'
}

async function load() {
  loading.value = true
  error.value = ''
  const res = await inviteApi.preview(props.token)
  loading.value = false
  if (!res.success) {
    error.value = friendlyPreviewError(res.status, res.message)
    return
  }
  preview.value = res.body
}

function goLogin() {
  router.push({ path: '/login', query: { next: `/invite/${props.token}` } })
}

async function accept() {
  accepting.value = true
  error.value = ''
  const res = await inviteApi.accept(props.token)
  accepting.value = false
  if (!res.success) {
    error.value = friendlyPreviewError(res.status, res.message)
    return
  }
  router.push(`/servers/${res.body.guildId}/${res.body.firstChannelId}`)
}

onMounted(load)
</script>

<template>
  <div class="bg-background text-foreground flex min-h-screen flex-col items-center justify-center px-6 py-12">
    <RouterLink to="/" class="mb-8 flex items-center gap-2 text-lg font-bold">
      <span class="bg-primary text-primary-foreground flex h-8 w-8 items-center justify-center rounded-xl">H</span>
      Hermes
    </RouterLink>

    <Card class="w-full max-w-md p-6 text-center">
      <p v-if="loading" class="text-muted-foreground text-sm">Carregando convite...</p>

      <template v-else-if="error && !preview">
        <h1 class="mb-2 text-xl font-extrabold">Convite inválido</h1>
        <p class="text-muted-foreground mb-4 text-sm">{{ error }}</p>
        <RouterLink to="/" class="text-sm font-semibold underline">Voltar ao início</RouterLink>
      </template>

      <template v-else-if="preview">
        <div
          class="bg-primary text-primary-foreground mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-2xl text-2xl font-extrabold"
        >
          {{ preview.name.slice(0, 1).toUpperCase() }}
        </div>
        <p class="text-muted-foreground text-xs font-bold tracking-wide">VOCÊ FOI CONVIDADO PARA</p>
        <h1 class="mb-1 text-2xl font-extrabold">{{ preview.name }}</h1>
        <p v-if="preview.description" class="text-muted-foreground mb-1 text-sm">{{ preview.description }}</p>
        <p class="text-muted-foreground mb-5 text-xs">{{ preview.memberCount }} membros</p>

        <p v-if="error" class="text-destructive mb-3 text-sm">{{ error }}</p>

        <template v-if="!auth.isAuthenticated">
          <Button class="w-full" @click="goLogin">Entrar para aceitar</Button>
          <p class="text-muted-foreground mt-3 text-xs">
            Sem conta?
            <RouterLink :to="{ path: '/register', query: { next: `/invite/${props.token}` } }" class="font-semibold underline">
              Criar conta
            </RouterLink>
          </p>
        </template>
        <Button v-else class="w-full" :disabled="accepting" @click="accept">
          {{ accepting ? 'Entrando...' : 'Entrar no servidor' }}
        </Button>
      </template>
    </Card>
  </div>
</template>
