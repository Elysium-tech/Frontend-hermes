<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import Button from '@/shared/components/ui/Button.vue'
import Card from '@/shared/components/ui/Card.vue'
import HermesLogo from '@/shared/components/HermesLogo.vue'
import { inviteApi, type InvitePreview } from '@/features/invites/services/invite.api'
import { useAuthStore } from '@/features/auth/state/useAuthStore'
import { resolveMediaUrl } from '@/features/chat/services/audio-media'
import { ROUTES } from '@/shared/constants/routes'

const props = defineProps<{ token: string }>()

const router = useRouter()
const auth = useAuthStore()

const preview = ref<InvitePreview | null>(null)
const loading = ref(true)
const accepting = ref(false)
const error = ref('')

const memberLabel = computed(() => {
  const count = preview.value?.memberCount ?? 0
  return `${count} ${count === 1 ? 'membro' : 'membros'}`
})

const expiryLabel = computed(() => {
  const value = preview.value?.expiresAt
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return `Convite válido até ${date.toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  })}`
})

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
  router.push(ROUTES.server(res.body.guildSlug || res.body.guildId, res.body.firstChannelId))
}

onMounted(load)
</script>

<template>
  <div class="bg-background text-foreground flex min-h-screen flex-col items-center justify-center px-4 py-10">
    <RouterLink to="/" class="focus-brand mb-8 rounded-lg" aria-label="Hermes, início">
      <HermesLogo size="lg" />
    </RouterLink>

    <Card class="w-full max-w-md overflow-hidden p-0">
      <div class="bg-brand-soft h-20" />
      <div class="-mt-10 px-6 pb-6 text-center">
        <div
          v-if="preview?.iconUrl"
          class="ring-card mx-auto mb-3 h-20 w-20 overflow-hidden rounded-2xl ring-4"
        >
          <img
            :src="resolveMediaUrl(preview.iconUrl)"
            :alt="preview.name"
            class="h-full w-full object-cover"
          />
        </div>
        <div
          v-else
          class="bg-brand text-brand-foreground ring-card mx-auto mb-3 flex h-20 w-20 items-center justify-center rounded-2xl text-2xl font-extrabold ring-4"
        >
          {{ preview ? preview.name.slice(0, 2).toUpperCase() : 'HE' }}
        </div>

        <p v-if="loading" class="text-muted-foreground py-6 text-sm">Carregando convite...</p>

        <template v-else-if="error && !preview">
          <h1 class="mb-2 text-xl font-extrabold">Convite inválido</h1>
          <p class="text-muted-foreground mb-5 text-sm">{{ error }}</p>
          <RouterLink to="/" class="text-brand-text text-sm font-semibold hover:underline">
            Voltar ao início
          </RouterLink>
        </template>

        <template v-else-if="preview">
          <p class="text-muted-foreground text-[11px] font-bold tracking-wide">VOCÊ FOI CONVIDADO PARA</p>
          <h1 class="mt-1 mb-1 text-2xl font-extrabold">{{ preview.name }}</h1>
          <p v-if="preview.description" class="text-muted-foreground mx-auto mb-2 max-w-xs text-sm">
            {{ preview.description }}
          </p>
          <p class="text-muted-foreground text-xs">{{ memberLabel }}</p>
          <p v-if="expiryLabel" class="text-muted-foreground mt-1 text-xs">{{ expiryLabel }}</p>

          <p v-if="error" class="text-destructive mt-4 text-sm">{{ error }}</p>

          <div class="mt-6">
            <Button v-if="!auth.isAuthenticated" class="w-full" @click="goLogin">
              Entrar para aceitar
            </Button>
            <Button v-else class="w-full" :loading="accepting" @click="accept">
              {{ accepting ? 'Entrando...' : 'Entrar no servidor' }}
            </Button>
          </div>

          <p v-if="!auth.isAuthenticated" class="text-muted-foreground mt-3 text-xs">
            Sem conta?
            <RouterLink
              :to="{ path: '/register', query: { next: `/invite/${props.token}` } }"
              class="text-brand-text font-semibold hover:underline"
            >
              Criar conta
            </RouterLink>
          </p>
        </template>
      </div>
    </Card>
  </div>
</template>
