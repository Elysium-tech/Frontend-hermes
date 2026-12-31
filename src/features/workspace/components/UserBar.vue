<script setup lang="ts">
import { useRouter } from 'vue-router'
import { Bell, BellOff, LogOut, Settings } from '@lucide/vue'
import Avatar from '@/shared/components/ui/Avatar.vue'
import { useAuthStore } from '@/features/auth/state/useAuthStore'
import { useNotifications } from '@/features/notifications/services/useNotifications'
import { backendStatusLabel, backendStatusToAvatar } from '@/features/profile/types/profile.schema'
import { userColor } from '@/shared/utils/user-color'

const router = useRouter()
const auth = useAuthStore()
const notifications = useNotifications()

async function handleLogout() {
  await auth.logout()
  router.push('/login')
}

function goToProfile() {
  router.push('/profile/me')
}
</script>

<template>
  <div class="bg-muted/60 border-border flex shrink-0 items-center gap-1 border-t px-2 py-2">
    <button
      type="button"
      class="focus-brand hover:bg-accent flex min-w-0 flex-1 items-center gap-2 rounded-lg px-1.5 py-1 text-left"
      @click="goToProfile"
    >
      <Avatar
        :src="auth.user?.avatarUrl ?? undefined"
        :fallback="auth.initials"
        :status="backendStatusToAvatar(auth.user?.status)"
        class="h-8 w-8 text-xs"
      />
      <span class="min-w-0 flex-1 leading-tight">
        <span
          class="block truncate text-[13px] font-semibold"
          :style="{ color: userColor(auth.user?.id || auth.displayName, auth.user?.nameColor) }"
        >
          {{ auth.displayName || '...' }}
        </span>
        <span class="text-muted-foreground block truncate text-[11px]">
          {{ backendStatusLabel(auth.user?.status) }}
        </span>
      </span>
    </button>
    <button
      type="button"
      class="focus-brand text-muted-foreground hover:bg-accent hover:text-foreground flex h-8 w-8 shrink-0 items-center justify-center rounded-md"
      :aria-label="notifications.enabled.value ? 'Desativar notificações' : 'Ativar notificações'"
      :title="notifications.enabled.value ? 'Notificações ativas' : 'Notificações desativadas'"
      :disabled="notifications.busy.value"
      @click="notifications.toggleNotifications()"
    >
      <Bell v-if="notifications.enabled.value" class="h-4 w-4" />
      <BellOff v-else class="h-4 w-4 opacity-60" />
    </button>
    <button
      type="button"
      class="focus-brand text-muted-foreground hover:bg-accent hover:text-foreground flex h-8 w-8 shrink-0 items-center justify-center rounded-md"
      aria-label="Editar perfil"
      title="Editar perfil"
      @click="goToProfile"
    >
      <Settings class="h-4 w-4" />
    </button>
    <button
      type="button"
      class="focus-brand text-muted-foreground hover:bg-destructive/10 hover:text-destructive flex h-8 w-8 shrink-0 items-center justify-center rounded-md"
      aria-label="Sair da conta"
      title="Sair"
      @click="handleLogout"
    >
      <LogOut class="h-4 w-4" />
    </button>
  </div>
</template>
