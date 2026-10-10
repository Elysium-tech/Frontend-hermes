<script setup lang="ts">
import { ref } from 'vue'
import { Check, ChevronDown, Copy, Hash, Share2, Volume2, Plus } from '@lucide/vue'
import type { Server } from '@/features/servers/types/server.schema'
import { cn } from '@/shared/utils/cn'
import UserBar from '@/features/workspace/components/UserBar.vue'
import { inviteApi } from '@/features/invites/services/invite.api'

const props = defineProps<{
  server: Server | null
  activeChannelId: string
  loading?: boolean
  guildId?: string
  canShare?: boolean
}>()
const emit = defineEmits<{ (e: 'select', id: string): void }>()

const sharing = ref(false)
const showShare = ref(false)
const inviteLink = ref('')
const inviteInfo = ref('')
const shareError = ref('')
const copied = ref(false)

function iconFor(icon: string) {
  return icon === 'volume' ? Volume2 : Hash
}

async function share() {
  if (!props.guildId) return
  if (inviteLink.value) {
    showShare.value = !showShare.value
    return
  }
  sharing.value = true
  shareError.value = ''
  const res = await inviteApi.create(props.guildId, {})
  sharing.value = false
  if (!res.success) {
    shareError.value = res.message
    showShare.value = true
    return
  }
  inviteLink.value = `${window.location.origin}/invite/${res.body.token}`
  inviteInfo.value = res.body.expiresAt
    ? `Expira em ${new Date(res.body.expiresAt).toLocaleString('pt-BR')}`
    : 'Sem expiração definida'
  showShare.value = true
}

async function copy() {
  if (!inviteLink.value) return
  try {
    await navigator.clipboard.writeText(inviteLink.value)
    copied.value = true
    setTimeout(() => (copied.value = false), 2000)
  } catch {
    const ta = document.createElement('textarea')
    ta.value = inviteLink.value
    document.body.appendChild(ta)
    ta.select()
    document.execCommand('copy')
    document.body.removeChild(ta)
    copied.value = true
    setTimeout(() => (copied.value = false), 2000)
  }
}
</script>

<template>
  <aside class="bg-card border-border flex w-60 shrink-0 flex-col border-r">
    <button class="border-border text-foreground flex h-12 items-center justify-between border-b px-4 text-[15px] font-bold shadow-sm">
      <span class="flex items-center gap-1">{{ server?.name ?? (loading ? 'Carregando...' : 'Servidor') }}</span>
      <ChevronDown class="text-muted-foreground h-4 w-4" />
    </button>

    <div v-if="canShare && guildId" class="border-border border-b px-3 py-2">
      <button
        class="text-muted-foreground hover:bg-accent hover:text-accent-foreground flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-[13px] font-semibold disabled:opacity-50"
        :disabled="sharing"
        @click="share"
      >
        <Share2 class="h-4 w-4" />
        {{ sharing ? 'Gerando...' : inviteLink ? 'Convite pronto' : 'Compartilhar' }}
      </button>
      <div v-if="showShare" class="mt-2 space-y-2">
        <p v-if="shareError" class="text-destructive px-1 text-xs">{{ shareError }}</p>
        <template v-else-if="inviteLink">
          <div class="bg-muted flex items-center gap-1 rounded-md px-2 py-1.5">
            <span class="text-foreground flex-1 truncate text-xs">{{ inviteLink }}</span>
            <button aria-label="Copiar link" class="hover:text-foreground shrink-0" @click="copy">
              <Check v-if="copied" class="h-4 w-4 text-emerald-500" />
              <Copy v-else class="h-4 w-4" />
            </button>
          </div>
          <p class="text-muted-foreground px-1 text-[11px]">{{ inviteInfo }}</p>
        </template>
      </div>
    </div>

    <div class="flex-1 overflow-y-auto px-2 py-2 scrollbar-thin">
      <p v-if="loading" class="text-muted-foreground px-2 py-4 text-sm">Carregando canais...</p>
      <p v-else-if="!server" class="text-muted-foreground px-2 py-4 text-sm">Nenhum servidor selecionado.</p>
      <template v-else>
        <div v-for="group in server.groups" :key="group.id" class="mb-4">
          <div v-if="group.label" class="mb-1 flex items-center justify-between px-2">
            <span class="text-muted-foreground flex items-center gap-1 text-[11px] font-bold tracking-wide">
              {{ group.label }}
              <ChevronDown class="h-3 w-3" />
            </span>
            <Plus class="text-muted-foreground hover:text-foreground h-4 w-4 cursor-pointer" />
          </div>
          <p v-if="!group.channels.length" class="text-muted-foreground px-2 py-2 text-[13px]">
            Nenhum canal ainda.
          </p>
          <button
            v-for="ch in group.channels"
            :key="ch.id"
            :class="cn(
              'text-muted-foreground hover:bg-accent hover:text-accent-foreground mb-0.5 flex w-full items-center gap-1.5 rounded-md px-2 py-1.5 text-left text-[14px]',
              activeChannelId === ch.id && 'bg-accent text-accent-foreground',
            )"
            @click="emit('select', ch.id)"
          >
            <component :is="iconFor(ch.icon)" class="h-4 w-4 shrink-0 opacity-70" />
            <span class="truncate">{{ ch.name }}</span>
          </button>
        </div>
      </template>
    </div>

    <UserBar />
  </aside>
</template>
