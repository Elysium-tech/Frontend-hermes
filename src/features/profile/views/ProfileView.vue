<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import { LogOut } from '@lucide/vue'
import Avatar from '@/shared/components/ui/Avatar.vue'
import Badge from '@/shared/components/ui/Badge.vue'
import Button from '@/shared/components/ui/Button.vue'
import ButtonLink from '@/shared/components/ui/ButtonLink.vue'
import Card from '@/shared/components/ui/Card.vue'
import Toast from '@/shared/components/ui/Toast.vue'
import HermesLogo from '@/shared/components/HermesLogo.vue'
import EditProfileForm from '@/features/profile/components/EditProfileForm.vue'
import { profileService, type PublicProfile } from '@/features/profile/services/profile.api'
import { backendStatusLabel, backendStatusToAvatar, type BackendStatus } from '@/features/profile/types/profile.schema'
import { useAuthStore } from '@/features/auth/state/useAuthStore'
import { userColor } from '@/shared/utils/user-color'

const props = defineProps<{ id?: string }>()

const router = useRouter()
const auth = useAuthStore()
const profile = ref<PublicProfile | null>(null)
const loading = ref(true)
const loadError = ref('')
const saving = ref(false)
const saveError = ref('')
const savedOk = ref(false)

const isOwnProfile = (id?: string) => {
  if (!id || id === 'me') return true
  return auth.user?.id === id || auth.user?.username === id
}

async function load() {
  loading.value = true
  loadError.value = ''
  const identifier = props.id ?? 'me'
  if (identifier === 'me' && auth.user) {
    profile.value = {
      id: auth.user.id,
      username: auth.user.username,
      displayName: auth.user.displayName,
      avatarUrl: auth.user.avatarUrl ?? null,
      nameColor: auth.user.nameColor ?? null,
      bio: auth.user.bio ?? null,
      status: auth.user.status,
      createdAt: String(auth.user.createdAt),
    }
    loading.value = false
    return
  }
  const res = await profileService.get(identifier)
  if (!res.success) loadError.value = res.message
  else profile.value = res.body
  loading.value = false
}

async function save(input: {
  displayName?: string
  bio?: string | null
  avatarUrl?: string | null
  nameColor?: string | null
  status?: BackendStatus
}) {
  saving.value = true
  saveError.value = ''
  savedOk.value = false
  const res = await profileService.updateMe(input)
  saving.value = false
  if (!res.success) {
    saveError.value = res.message
    return
  }
  auth.applyMe(res.body)
  savedOk.value = true
  await load()
}

async function logout() {
  await auth.logout()
  router.push('/login')
}

function formatDate(value?: string) {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' })
}

onMounted(load)
watch(() => props.id, load)
watch(
  () => auth.user,
  () => {
    if (isOwnProfile(props.id)) load()
  },
)
</script>

<template>
  <div class="bg-background text-foreground min-h-screen">
    <header class="border-border mx-auto flex h-16 max-w-4xl items-center justify-between gap-3 border-b px-4 sm:px-6">
      <RouterLink to="/" class="focus-brand rounded-lg" aria-label="Hermes, início">
        <HermesLogo />
      </RouterLink>
      <div class="flex items-center gap-2">
        <ButtonLink to="/servers" variant="outline" size="sm">Voltar ao app</ButtonLink>
        <Button variant="ghost" size="sm" @click="logout">
          <LogOut class="h-4 w-4" />
          Sair
        </Button>
      </div>
    </header>

    <main class="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-6">
      <div v-if="loading" class="border-border bg-card animate-pulse rounded-2xl border p-6">
        <div class="flex items-center gap-4">
          <div class="bg-muted h-20 w-20 rounded-full" />
          <div class="flex-1 space-y-2">
            <div class="bg-muted h-5 w-48 rounded" />
            <div class="bg-muted h-3 w-64 rounded" />
            <div class="bg-muted h-3 w-40 rounded" />
          </div>
        </div>
      </div>

      <p v-else-if="loadError" class="text-destructive text-sm">{{ loadError }}</p>

      <template v-else-if="profile">
        <Card class="flex flex-col gap-4 p-6 sm:flex-row sm:items-center">
          <Avatar
            :src="profile.avatarUrl ?? undefined"
            :fallback="profile.displayName"
            :status="backendStatusToAvatar(profile.status)"
            class="h-20 w-20 text-xl"
          />
          <div class="min-w-0 flex-1">
            <div class="flex flex-wrap items-center gap-2">
              <h1
                class="truncate text-2xl font-extrabold"
                :style="{ color: userColor(profile.id || profile.username, profile.nameColor) }"
              >
                {{ profile.displayName }}
              </h1>
              <Badge variant="brand">{{ backendStatusLabel(profile.status) }}</Badge>
            </div>
            <p class="text-muted-foreground text-sm">
              @{{ profile.username }}
              <span v-if="profile.createdAt"> · entrou em {{ formatDate(profile.createdAt) }}</span>
            </p>
            <p v-if="profile.bio" class="mt-3 text-sm">{{ profile.bio }}</p>
            <p v-else class="text-muted-foreground mt-3 text-sm">Sem bio por enquanto.</p>
          </div>
        </Card>

        <section v-if="isOwnProfile(props.id)" class="space-y-3">
          <h2 class="text-lg font-bold">Editar perfil</h2>
          <EditProfileForm :user="auth.user" :saving="saving" :server-error="saveError" @save="save" />
        </section>
      </template>
    </main>

    <Toast
      :open="savedOk"
      title="Perfil atualizado"
      description="Suas alterações foram salvas com sucesso."
      variant="success"
      @close="savedOk = false"
    />
  </div>
</template>
