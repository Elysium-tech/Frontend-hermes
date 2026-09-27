<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'
import Avatar from '@/shared/components/ui/Avatar.vue'
import Badge from '@/shared/components/ui/Badge.vue'
import Button from '@/shared/components/ui/Button.vue'
import Card from '@/shared/components/ui/Card.vue'
import EditProfileForm from '@/features/profile/components/EditProfileForm.vue'
import { profileService, type PublicProfile } from '@/features/profile/services/profile.api'
import { backendStatusLabel, backendStatusToAvatar, type BackendStatus } from '@/features/profile/types/profile.schema'
import { useAuthStore } from '@/features/auth/state/useAuthStore'

const props = defineProps<{ id?: string }>()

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

async function save(input: { displayName?: string; bio?: string | null; avatarUrl?: string | null; status?: BackendStatus }) {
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

function formatDate(value?: string) {
  if (!value) return ''
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return value
  return d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' })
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
    <header class="mx-auto flex h-16 max-w-4xl items-center justify-between px-6">
      <RouterLink to="/" class="flex items-center gap-2 text-lg font-bold">
        <span class="bg-primary text-primary-foreground flex h-8 w-8 items-center justify-center rounded-xl">H</span>
        Hermes
      </RouterLink>
      <div class="flex items-center gap-2">
        <RouterLink to="/servers/arcadium/midia">
          <Button variant="ghost" size="sm">Abrir app</Button>
        </RouterLink>
        <RouterLink to="/profile/me">
          <Button variant="outline" size="sm">Meu perfil</Button>
        </RouterLink>
      </div>
    </header>

    <main class="mx-auto max-w-4xl space-y-6 px-6 pb-16">
      <div v-if="loading" class="text-muted-foreground">Carregando perfil...</div>
      <div v-else-if="loadError" class="text-destructive">{{ loadError }}</div>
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
              <h1 class="truncate text-2xl font-extrabold">{{ profile.displayName }}</h1>
              <Badge variant="secondary">{{ backendStatusLabel(profile.status) }}</Badge>
            </div>
            <p class="text-muted-foreground">@{{ profile.username }} · desde {{ formatDate(profile.createdAt) }}</p>
            <p v-if="profile.bio" class="mt-2 text-sm">{{ profile.bio }}</p>
            <p v-else class="text-muted-foreground mt-2 text-sm">Sem bio por enquanto.</p>
          </div>
        </Card>

        <section v-if="isOwnProfile(props.id)" class="space-y-3">
          <h2 class="text-lg font-bold">Editar perfil</h2>
          <EditProfileForm :user="auth.user" :saving="saving" :server-error="saveError" @save="save" />
          <p v-if="savedOk" class="text-sm text-emerald-500">Perfil atualizado.</p>
        </section>
      </template>
    </main>
  </div>
</template>
