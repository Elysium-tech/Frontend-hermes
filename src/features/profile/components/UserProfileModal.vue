<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { AtSign, CalendarDays, Loader2 } from '@lucide/vue'
import Modal from '@/shared/components/ui/Modal.vue'
import Avatar from '@/shared/components/ui/Avatar.vue'
import Badge from '@/shared/components/ui/Badge.vue'
import { useProfileModalStore } from '@/features/profile/state/useProfileModalStore'
import { profileService, type PublicProfile } from '@/features/profile/services/profile.api'
import { useMembersStore } from '@/features/members/state/useMembersStore'
import { presenceFromStatus, type Presence } from '@/features/members/types/member.schema'
import { userColor } from '@/shared/utils/user-color'

const store = useProfileModalStore()
const members = useMembersStore()

const loading = ref(false)
const error = ref('')
const profile = ref<PublicProfile | null>(null)

const PRESENCE_LABEL: Record<Presence, string> = {
  online: 'Disponível',
  idle: 'Ausente',
  dnd: 'Não perturbe',
  offline: 'Offline',
}

const member = computed(() => {
  const target = store.target
  if (!target) return null
  const username = (target.username ?? '').toLowerCase()
  return (
    members.members.find(
      (item) =>
        item.id === target.identifier ||
        (username && item.username?.toLowerCase() === username) ||
        item.name === target.name,
    ) ?? null
  )
})

const displayName = computed(
  () =>
    profile.value?.displayName ||
    member.value?.name ||
    store.target?.name ||
    store.target?.identifier ||
    'Usuário',
)
const username = computed(
  () => profile.value?.username || member.value?.username || store.target?.username || '',
)
const avatarUrl = computed(
  () => profile.value?.avatarUrl ?? member.value?.avatarUrl ?? store.target?.avatarUrl ?? null,
)
const color = computed(
  () => profile.value?.nameColor ?? member.value?.color ?? store.target?.color ?? null,
)
const bio = computed(() => profile.value?.bio?.trim() || '')
const presence = computed<Presence | undefined>(() => {
  if (profile.value) return presenceFromStatus(profile.value.status)
  return member.value?.presence ?? store.target?.presence ?? undefined
})
const roleLabel = computed(() => member.value?.roleLabel ?? store.target?.roleLabel ?? '')
const memberSince = computed(() => formatDate(profile.value?.createdAt))

function formatDate(value?: string | null): string {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' })
}

function close() {
  store.closeProfile()
}

watch(
  [() => store.open, () => store.target?.identifier],
  async ([isOpen, identifier]) => {
    if (!isOpen || !identifier) return
    loading.value = true
    error.value = ''
    profile.value = null
    try {
      const res = await profileService.get(identifier)
      if (store.target?.identifier !== identifier) return
      if (res.success) {
        profile.value = res.body
      } else {
        error.value = res.message || 'Perfil não encontrado'
      }
    } catch {
      if (store.target?.identifier === identifier) {
        error.value = 'Não foi possível carregar o perfil'
      }
    } finally {
      if (store.target?.identifier === identifier) loading.value = false
    }
  },
  { immediate: true },
)
</script>

<template>
  <Modal :open="store.open" title="Perfil" @close="close">
    <div v-if="loading && !member && !store.target?.name" class="flex justify-center py-10">
      <Loader2 class="text-muted-foreground h-6 w-6 animate-spin" />
    </div>
    <div v-else-if="error && !member && !store.target?.name" class="space-y-2 py-6 text-center">
      <p class="text-foreground text-sm font-semibold">Perfil não encontrado</p>
      <p class="text-muted-foreground text-xs">{{ error }}</p>
    </div>
    <div v-else class="flex flex-col items-center gap-3 py-2 text-center">
      <div class="relative">
        <Avatar
          :src="avatarUrl ?? undefined"
          :fallback="displayName.slice(0, 2).toUpperCase()"
          class="h-20 w-20 text-2xl"
          :status="presence"
        />
      </div>
      <div class="min-w-0 space-y-1">
        <h3
          class="text-foreground truncate text-lg font-bold"
          :style="{ color: userColor(member?.id || username || displayName, color) }"
        >
          {{ displayName }}
        </h3>
        <p v-if="username" class="text-muted-foreground flex items-center justify-center gap-1 text-xs">
          <AtSign class="h-3.5 w-3.5" />
          {{ username }}
        </p>
      </div>

      <div class="flex flex-wrap items-center justify-center gap-1.5">
        <Badge v-if="roleLabel" variant="secondary">{{ roleLabel }}</Badge>
        <span
          v-if="presence"
          class="border-border text-muted-foreground inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium"
        >
          <span
            class="h-1.5 w-1.5 rounded-full"
            :class="{
              'bg-presence-online': presence === 'online',
              'bg-presence-idle': presence === 'idle',
              'bg-presence-dnd': presence === 'dnd',
              'bg-presence-offline': presence === 'offline',
            }"
          />
          {{ PRESENCE_LABEL[presence] }}
        </span>
      </div>

      <div class="bg-muted/50 border-border w-full rounded-xl border px-3.5 py-3 text-left">
        <p class="text-muted-foreground mb-1 text-[10px] font-bold tracking-wide uppercase">
          Sobre
        </p>
        <p
          v-if="bio"
          class="text-foreground/90 text-sm leading-relaxed break-words whitespace-pre-wrap"
        >
          {{ bio }}
        </p>
        <p v-else class="text-muted-foreground text-sm italic">Sem bio.</p>
      </div>

      <p v-if="memberSince" class="text-muted-foreground flex items-center gap-1.5 text-[11px]">
        <CalendarDays class="h-3.5 w-3.5" />
        Membro desde {{ memberSince }}
      </p>
      <p v-if="error && member" class="text-muted-foreground text-[11px]">
        Não foi possível carregar o perfil completo.
      </p>
    </div>
  </Modal>
</template>
