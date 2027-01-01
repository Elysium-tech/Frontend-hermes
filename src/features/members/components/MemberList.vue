<script setup lang="ts">
import { computed, ref } from 'vue'
import { Ellipsis } from '@lucide/vue'
import {
  roleRank,
  type AssignableRole,
  type Member,
  type MemberGroup,
} from '@/features/members/types/member.schema'
import Avatar from '@/shared/components/ui/Avatar.vue'
import Badge from '@/shared/components/ui/Badge.vue'
import { cn } from '@/shared/utils/cn'
import { userColor } from '@/shared/utils/user-color'
import {
  anchorRectFromTarget,
  useProfileModalStore,
} from '@/features/profile/state/useProfileModalStore'

interface MemberAction {
  key: string
  label: string
  danger?: boolean
  run: () => void
}

const props = withDefaults(
  defineProps<{
    groups: MemberGroup[]
    loading?: boolean
    error?: string
    flush?: boolean
    guildId?: string
    myRole?: string
    currentUserId?: string
    canManageRoles?: boolean
    isOwner?: boolean
    busy?: boolean
  }>(),
  { canManageRoles: false, isOwner: false, busy: false },
)

const emit = defineEmits<{
  (e: 'transfer', payload: { userId: string; name: string }): void
  (
    e: 'set-role',
    payload: { userId: string; name: string; role: AssignableRole },
  ): void
}>()

const openMenuFor = ref<string | null>(null)
const profileModal = useProfileModalStore()

function openProfile(member: Member, event?: MouseEvent) {
  profileModal.openProfile(
    member.id,
    {
      name: member.name,
      username: member.username,
      avatarUrl: member.avatarUrl,
      color: member.color,
      role: member.role,
      roleLabel: member.roleLabel,
      presence: member.presence,
    },
    anchorRectFromTarget(event?.currentTarget ?? null),
  )
}

const total = computed(() =>
  props.groups.reduce((sum, group) => sum + group.members.length, 0),
)

function toggleMenu(memberId: string) {
  if (props.busy) return
  openMenuFor.value = openMenuFor.value === memberId ? null : memberId
}

function actionsFor(member: Member): MemberAction[] {
  if (!props.guildId || props.busy || member.id === props.currentUserId) return []
  const target = (member.role ?? 'MEMBER').toUpperCase()
  if (target === 'OWNER') return []

  const actor = (props.myRole ?? 'MEMBER').toUpperCase()
  const owner = props.isOwner || actor === 'OWNER'
  const canManage = props.canManageRoles || owner
  const actorRank = roleRank(actor)
  const targetRank = roleRank(target)
  const actions: MemberAction[] = []

  if (owner) {
    actions.push({
      key: 'transfer',
      label: 'Transferir propriedade',
      run: () => emit('transfer', { userId: member.id, name: member.name }),
    })
  }

  if (!canManage || (!owner && targetRank >= actorRank)) return actions

  if (target !== 'ADMIN' && roleRank('ADMIN') <= actorRank) {
    actions.push({
      key: 'role-ADMIN',
      label: 'Tornar administrador',
      run: () => emit('set-role', { userId: member.id, name: member.name, role: 'ADMIN' }),
    })
  }
  if (target === 'ADMIN') {
    actions.push({
      key: 'role-MEMBER-from-admin',
      label: 'Remover administrador',
      danger: true,
      run: () => emit('set-role', { userId: member.id, name: member.name, role: 'MEMBER' }),
    })
  }
  if (target === 'MEMBER' && roleRank('MODERATOR') <= actorRank) {
    actions.push({
      key: 'role-MODERATOR',
      label: 'Tornar moderador',
      run: () => emit('set-role', { userId: member.id, name: member.name, role: 'MODERATOR' }),
    })
  }
  if (target === 'MODERATOR') {
    actions.push({
      key: 'role-MEMBER-from-mod',
      label: 'Remover moderador',
      danger: true,
      run: () => emit('set-role', { userId: member.id, name: member.name, role: 'MEMBER' }),
    })
  }
  return actions
}
</script>

<template>
  <aside
    :class="
      cn(
        'bg-card border-border flex shrink-0 flex-col overflow-hidden',
        flush ? 'h-full w-full border-0' : 'hidden w-60 border-l lg:flex',
      )
    "
    aria-label="Membros do servidor"
  >
    <div v-if="!flush" class="border-border flex h-14 shrink-0 items-center justify-between border-b px-4">
      <p class="text-foreground text-sm font-semibold">Membros</p>
      <Badge v-if="total" variant="secondary">{{ total }}</Badge>
    </div>

    <div class="flex-1 overflow-y-auto px-2 py-3 scrollbar-thin">
      <template v-if="loading">
        <div v-for="i in 5" :key="i" class="flex animate-pulse items-center gap-2 px-2 py-2">
          <div class="bg-muted h-8 w-8 rounded-full" />
          <div class="bg-muted h-3 w-28 rounded" />
        </div>
      </template>

      <p v-else-if="error" class="text-muted-foreground px-2 py-4 text-sm">{{ error }}</p>

      <p v-else-if="!groups.length" class="text-muted-foreground px-2 py-4 text-sm">
        Nenhum membro por aqui.
      </p>

      <template v-else>
        <div v-for="group in groups" :key="group.id" class="mb-4">
          <p class="text-muted-foreground px-2 py-1 text-[11px] font-bold tracking-wide uppercase">
            {{ group.label }} · {{ group.members.length }}
          </p>
          <div v-for="member in group.members" :key="member.id" class="mb-0.5">
            <div
              class="group hover:bg-accent/50 flex min-h-11 items-center gap-2 rounded-lg px-2 py-1.5"
              :class="member.presence === 'offline' && 'opacity-55'"
            >
              <button
                type="button"
                class="focus-brand flex min-w-0 flex-1 items-center gap-2 rounded-lg text-left"
                :aria-label="`Ver perfil de ${member.name}`"
                @click="openProfile(member, $event)"
              >
                <Avatar
                  :src="member.avatarUrl ?? undefined"
                  :fallback="member.fallback"
                  class="h-8 w-8 text-[11px]"
                  :status="member.presence"
                />
                <div class="min-w-0 flex-1 leading-tight">
                  <p
                    class="flex items-center gap-1.5 truncate text-[13px] font-semibold"
                    :style="{ color: userColor(member.id, member.color) }"
                  >
                    {{ member.name }}
                    <Badge v-if="member.bot" variant="secondary">APP</Badge>
                  </p>
                  <p v-if="member.roleLabel" class="text-muted-foreground truncate text-[11px]">
                    {{ member.roleLabel }}
                  </p>
                </div>
              </button>
              <button
                v-if="actionsFor(member).length"
                type="button"
                class="focus-brand text-muted-foreground hover:bg-background hover:text-foreground flex h-7 w-7 shrink-0 items-center justify-center rounded-md opacity-70 transition-opacity group-hover:opacity-100 focus:opacity-100"
                :class="openMenuFor === member.id && 'bg-background text-foreground opacity-100'"
                :aria-label="`Ações de ${member.name}`"
                aria-haspopup="menu"
                :aria-expanded="openMenuFor === member.id"
                :disabled="busy"
                @click="toggleMenu(member.id)"
              >
                <Ellipsis class="h-4 w-4" />
              </button>
            </div>

            <div
              v-if="openMenuFor === member.id && actionsFor(member).length"
              class="border-border bg-popover mx-2 mb-1 space-y-0.5 rounded-lg border p-1 shadow-sm"
              role="menu"
              :aria-label="`Ações de ${member.name}`"
            >
              <button
                v-for="action in actionsFor(member)"
                :key="action.key"
                type="button"
                role="menuitem"
                class="focus-brand hover:bg-accent w-full rounded-md px-2.5 py-1.5 text-left text-xs font-medium disabled:opacity-50"
                :class="action.danger ? 'text-destructive' : 'text-foreground'"
                :disabled="busy"
                @click="openMenuFor = null; action.run()"
              >
                {{ action.label }}
              </button>
            </div>
          </div>
        </div>
      </template>
    </div>
  </aside>
</template>
