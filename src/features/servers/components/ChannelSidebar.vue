<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { Check, ChevronDown, Copy, Hash, Pencil, Plus, Share2, Trash2, UserPlus, Volume2 } from '@lucide/vue'
import { onClickOutside } from '@vueuse/core'
import { guildShort, type Server } from '@/features/servers/types/server.schema'
import type { CallParticipant } from '@/features/calls/types/call.types'
import { resolveMediaUrl } from '@/features/chat/services/audio-media'
import { cn } from '@/shared/utils/cn'
import { userColor } from '@/shared/utils/user-color'
import UserBar from '@/features/workspace/components/UserBar.vue'
import Avatar from '@/shared/components/ui/Avatar.vue'
import Button from '@/shared/components/ui/Button.vue'
import Modal from '@/shared/components/ui/Modal.vue'
import { inviteApi } from '@/features/invites/services/invite.api'

const props = defineProps<{
  server: Server | null
  activeChannelId: string
  loading?: boolean
  guildId?: string
  canShare?: boolean
  canManage?: boolean
  canEditServer?: boolean
  canDeleteServer?: boolean
  flush?: boolean
  voiceParticipants?: Record<string, CallParticipant[]>
}>()

const emit = defineEmits<{
  (e: 'select', id: string): void
  (e: 'join-voice', id: string): void
  (e: 'create-channel'): void
  (e: 'edit-server'): void
  (e: 'delete-server'): void
  (e: 'channel-contextmenu', id: string, event: MouseEvent): void
}>()

const menu = ref<HTMLElement | null>(null)
const menuOpen = ref(false)
const showInvite = ref(false)
const creatingInvite = ref(false)
const inviteLink = ref('')
const inviteInfo = ref('')
const inviteError = ref('')
const copied = ref(false)
const headerIconFailed = ref(false)
const serverIconUrl = computed(() =>
  props.server?.iconUrl ? resolveMediaUrl(props.server.iconUrl) : null,
)

watch(serverIconUrl, () => {
  headerIconFailed.value = false
})

onClickOutside(menu, () => (menuOpen.value = false))

function iconFor(icon: string) {
  return icon === 'volume' ? Volume2 : Hash
}

function participantsFor(channelId: string): CallParticipant[] {
  return props.voiceParticipants?.[channelId] ?? []
}

function initialsOf(participant: CallParticipant): string {
  return (participant.displayName || participant.username || '?').slice(0, 2).toUpperCase()
}

function channelAriaLabel(channel: {
  name: string
  unreadCount?: number
  mentionCount?: number
}): string {
  const parts = [channel.name]
  const unread = channel.unreadCount ?? 0
  const mentions = channel.mentionCount ?? 0
  if (unread > 0) parts.push(`${unread} ${unread === 1 ? 'mensagem não lida' : 'mensagens não lidas'}`)
  if (mentions > 0) parts.push(`${mentions} ${mentions === 1 ? 'menção' : 'menções'}`)
  return parts.join(', ')
}

function openCreate() {
  menuOpen.value = false
  emit('create-channel')
}

function openInvite() {
  menuOpen.value = false
  showInvite.value = true
  if (!inviteLink.value) void createInvite()
}

async function createInvite() {
  const guildIdentifier = props.server?.slug || props.guildId
  if (!guildIdentifier || creatingInvite.value) return
  creatingInvite.value = true
  inviteError.value = ''
  const res = await inviteApi.create(guildIdentifier, {})
  creatingInvite.value = false
  if (!res.success) {
    inviteError.value = res.message
    return
  }
  inviteLink.value = `${window.location.origin}/invite/${res.body.token}`
  inviteInfo.value = res.body.expiresAt
    ? `Expira em ${new Date(res.body.expiresAt).toLocaleDateString('pt-BR', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      })}`
    : 'Este link não expira'
}

async function copy() {
  if (!inviteLink.value) return
  try {
    await navigator.clipboard.writeText(inviteLink.value)
  } catch {
    const field = document.createElement('textarea')
    field.value = inviteLink.value
    document.body.appendChild(field)
    field.select()
    document.execCommand('copy')
    document.body.removeChild(field)
  }
  copied.value = true
  setTimeout(() => (copied.value = false), 2000)
}
</script>

<template>
  <aside
    :class="
      cn(
        'bg-card border-border flex shrink-0 flex-col overflow-hidden',
        flush ? 'h-full w-full border-0' : 'hidden w-60 border-r md:flex',
      )
    "
    aria-label="Canais do servidor"
  >
    <div ref="menu" class="relative shrink-0">
      <button
        type="button"
        class="focus-brand border-border hover:bg-accent flex h-14 w-full items-center justify-between gap-2 border-b px-4 text-left"
        :aria-expanded="menuOpen"
        aria-haspopup="menu"
        @click="menuOpen = !menuOpen"
      >
        <div class="flex min-w-0 items-center gap-2.5">
          <div
            v-if="server"
            class="bg-muted text-muted-foreground flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-full text-[11px] font-bold"
          >
            <img
              v-if="serverIconUrl && !headerIconFailed"
              :src="serverIconUrl"
              :alt="server.name"
              class="h-full w-full object-cover"
              @error="headerIconFailed = true"
            />
            <span v-else>{{ guildShort(server.name) }}</span>
          </div>
          <span class="truncate text-[15px] font-bold">
            {{ server?.name ?? (loading ? 'Carregando...' : 'Servidor') }}
          </span>
        </div>
        <ChevronDown
          class="motion-transform text-muted-foreground h-4 w-4 shrink-0"
          :class="menuOpen && 'rotate-180'"
        />
      </button>

      <Transition name="motion-pop">
        <div
          v-if="menuOpen"
          role="menu"
          style="transform-origin: top center"
        class="bg-popover text-popover-foreground border-border absolute inset-x-2 top-14 z-40 rounded-xl border p-1 shadow-xl"
      >
        <button
          v-if="canManage"
          type="button"
          role="menuitem"
          class="hover:bg-accent hover:text-accent-foreground focus-brand flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm"
          @click="openCreate"
        >
          <Plus class="h-4 w-4" />
          Criar canal
        </button>
        <button
          v-if="canShare"
          type="button"
          role="menuitem"
          class="hover:bg-accent hover:text-accent-foreground focus-brand flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm"
          @click="openInvite"
        >
          <UserPlus class="h-4 w-4" />
          Convidar pessoas
        </button>
        <button
          v-if="canEditServer"
          type="button"
          role="menuitem"
          class="hover:bg-accent hover:text-accent-foreground focus-brand flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm"
          @click="() => { menuOpen = false; emit('edit-server') }"
        >
          <Pencil class="h-4 w-4" />
          Editar servidor
        </button>
        <button
          v-if="canDeleteServer"
          type="button"
          role="menuitem"
          class="text-destructive hover:bg-destructive/10 focus-brand flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm"
          @click="() => { menuOpen = false; emit('delete-server') }"
        >
          <Trash2 class="h-4 w-4" />
          Apagar servidor
        </button>
        <p
          v-if="!canManage && !canShare && !canEditServer && !canDeleteServer"
          class="text-muted-foreground px-2.5 py-2 text-xs"
        >
          Você não tem permissão para gerenciar este servidor.
        </p>
        </div>
      </Transition>
    </div>

    <div class="flex-1 overflow-y-auto px-2 py-3 scrollbar-thin">
      <p v-if="loading" class="text-muted-foreground px-2 py-4 text-sm">Carregando canais...</p>
      <p v-else-if="!server" class="text-muted-foreground px-2 py-4 text-sm">
        Nenhum servidor selecionado.
      </p>
      <template v-else>
        <div v-for="group in server.groups" :key="group.id" class="mb-4">
          <div class="mb-1 flex items-center justify-between gap-1 px-2">
            <span
              v-if="group.label"
              class="text-muted-foreground flex items-center gap-1 text-[11px] font-bold tracking-wide uppercase"
            >
              {{ group.label }}
              <ChevronDown class="h-3 w-3" />
            </span>
            <button
              v-if="canManage"
              type="button"
              class="text-muted-foreground hover:bg-accent hover:text-foreground focus-brand flex h-8 w-8 items-center justify-center rounded-md"
              :aria-label="`Criar canal em ${group.label || 'canais'}`"
              @click="emit('create-channel')"
            >
              <Plus class="h-4 w-4" />
            </button>
          </div>

          <p v-if="!group.channels.length" class="text-muted-foreground px-2 py-2 text-[13px]">
            Nenhum canal ainda.
          </p>

          <div v-for="channel in group.channels" :key="channel.id" class="mb-0.5">
            <button
              type="button"
              :class="
                cn(
                  'focus-brand text-muted-foreground hover:bg-accent hover:text-accent-foreground flex min-h-9 w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-[14px]',
                  activeChannelId === channel.id && 'bg-accent text-foreground font-medium',
                )
              "
              :aria-label="channelAriaLabel(channel)"
              @click="channel.icon === 'volume' ? emit('join-voice', channel.id) : emit('select', channel.id)"
              @contextmenu.prevent="emit('channel-contextmenu', channel.id, $event)"
            >
              <component :is="iconFor(channel.icon)" class="h-4 w-4 shrink-0 opacity-70" />
              <span
                class="truncate"
                :class="
                  (channel.unreadCount ?? 0) > 0 &&
                  activeChannelId !== channel.id &&
                  'text-foreground font-semibold'
                "
              >
                {{ channel.name }}
              </span>
              <span class="ml-auto flex shrink-0 items-center gap-1.5">
                <span
                  v-if="participantsFor(channel.id).length"
                  class="text-muted-foreground shrink-0 text-[11px] tabular-nums"
                >
                  {{ participantsFor(channel.id).length }}
                </span>
                <span
                  v-if="(channel.mentionCount ?? 0) > 0"
                  class="bg-destructive text-destructive-foreground inline-flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] leading-none font-bold tabular-nums"
                  :title="`${channel.mentionCount ?? 0} ${(channel.mentionCount ?? 0) === 1 ? 'menção' : 'menções'}`"
                >
                  @{{ (channel.mentionCount ?? 0) > 99 ? '99+' : (channel.mentionCount ?? 0) }}
                </span>
                <span
                  v-else-if="(channel.unreadCount ?? 0) > 0"
                  class="text-muted-foreground inline-flex shrink-0 items-center gap-1 text-[10px] font-semibold tabular-nums"
                  :title="`${channel.unreadCount ?? 0} não ${(channel.unreadCount ?? 0) === 1 ? 'lida' : 'lidas'}`"
                >
                  <span class="bg-foreground/60 h-1.5 w-1.5 rounded-full" aria-hidden="true" />
                  {{ (channel.unreadCount ?? 0) > 99 ? '99+' : (channel.unreadCount ?? 0) }}
                </span>
              </span>
            </button>

            <div
              v-if="channel.icon === 'volume' && participantsFor(channel.id).length"
              class="mb-1 ml-5 flex flex-col gap-0.5 border-l border-border pl-2.5"
            >
              <div
                v-for="participant in participantsFor(channel.id)"
                :key="participant.userId"
                class="flex min-w-0 items-center gap-1.5 rounded-md px-1 py-0.5"
              >
                <Avatar
                  :src="participant.avatarUrl ?? undefined"
                  :fallback="initialsOf(participant)"
                  class="h-5 w-5 text-[9px]"
                />
                <span
                  class="truncate text-[12px] font-medium"
                  :style="{ color: userColor(participant.userId || participant.username, participant.color) }"
                >
                  {{ participant.displayName || participant.username || 'Participante' }}
                </span>
              </div>
            </div>
          </div>
        </div>
      </template>
    </div>

    <UserBar />

    <Modal
      :open="showInvite"
      :title="server ? `Convidar para ${server.name}` : 'Convidar pessoas'"
      description="Quem abrir este link e entrar na conta passa a fazer parte do servidor."
      @close="showInvite = false"
    >
      <div v-if="creatingInvite" class="text-muted-foreground py-6 text-center text-sm">
        Gerando convite...
      </div>
      <div v-else-if="inviteError" class="space-y-3">
        <p class="text-destructive text-sm">{{ inviteError }}</p>
        <Button variant="outline" size="sm" @click="createInvite">Tentar de novo</Button>
      </div>
      <div v-else class="space-y-3">
        <div class="bg-muted flex items-center gap-2 rounded-lg px-3 py-2">
          <span class="text-foreground min-w-0 flex-1 truncate text-xs">{{ inviteLink }}</span>
          <Button
            variant="ghost"
            size="icon-sm"
            :aria-label="copied ? 'Link copiado' : 'Copiar link'"
            @click="copy"
          >
            <Check v-if="copied" class="text-presence-online h-4 w-4" />
            <Copy v-else class="h-4 w-4" />
          </Button>
        </div>
        <p class="text-muted-foreground text-xs">{{ inviteInfo }}</p>
      </div>
      <template #footer>
        <Button variant="outline" @click="showInvite = false">Fechar</Button>
        <Button :disabled="!inviteLink" @click="copy">
          <Share2 class="h-4 w-4" />
          {{ copied ? 'Copiado' : 'Copiar convite' }}
        </Button>
      </template>
    </Modal>
  </aside>
</template>
