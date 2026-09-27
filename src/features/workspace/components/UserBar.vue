<script setup lang="ts">
import { useRouter } from 'vue-router'
import { LogOut, Mic, Headphones, Settings } from '@lucide/vue'
import Avatar from '@/shared/components/ui/Avatar.vue'
import { useAuthStore } from '@/features/auth/state/useAuthStore'
import { backendStatusLabel, backendStatusToAvatar } from '@/features/profile/types/profile.schema'

const router = useRouter()
const auth = useAuthStore()

async function handleLogout() {
  await auth.logout()
  router.push('/login')
}

function goToProfile() {
  router.push('/profile/me')
}
</script>

<template>
  <div class="bg-muted flex items-center gap-2 px-2 py-2">
    <button class="flex min-w-0 flex-1 items-center gap-2 text-left" @click="goToProfile">
      <Avatar
        :src="auth.user?.avatarUrl ?? undefined"
        :fallback="auth.initials"
        :status="backendStatusToAvatar(auth.user?.status)"
        class="h-8 w-8 text-xs"
      />
      <div class="min-w-0 flex-1 leading-tight">
        <p class="text-foreground truncate text-[13px] font-semibold">
          {{ auth.displayName || '...' }}
        </p>
        <p class="text-muted-foreground text-[11px]">
          {{ backendStatusLabel(auth.user?.status) }}
        </p>
      </div>
    </button>
    <Mic class="text-muted-foreground hover:text-foreground h-4 w-4 cursor-pointer" />
    <Headphones class="text-muted-foreground hover:text-foreground h-4 w-4 cursor-pointer" />
    <button aria-label="Meu perfil" @click="goToProfile">
      <Settings class="text-muted-foreground hover:text-foreground h-4 w-4 cursor-pointer" />
    </button>
    <button aria-label="Sair" @click="handleLogout">
      <LogOut class="text-muted-foreground hover:text-foreground h-4 w-4 cursor-pointer" />
    </button>
  </div>
</template>
