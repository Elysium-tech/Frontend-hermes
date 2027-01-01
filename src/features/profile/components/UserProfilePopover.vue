<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { AtSign, CalendarDays, Loader2 } from '@lucide/vue'
import Avatar from '@/shared/components/ui/Avatar.vue'
import Badge from '@/shared/components/ui/Badge.vue'
import { useProfileModalStore } from '@/features/profile/state/useProfileModalStore'
import { profileService, type PublicProfile } from '@/features/profile/services/profile.api'
import { useMembersStore } from '@/features/members/state/useMembersStore'
import { presenceFromStatus, type Presence } from '@/features/members/types/member.schema'
import { userColor } from '@/shared/utils/user-color'

const CARD_WIDTH = 320
const CARD_MIN_HEIGHT = 170
const NOTCH_RADIUS = 40
const CORNER_RADIUS = 20
const TOP_EDGE_START = 84
const LEFT_EDGE_END = 84
// Pontos do arco e controles das curvas suaves ao redor do avatar (centro 34,34).
const SHOULDER_LEFT = { x: 11.06, y: 66.77 }
const SHOULDER_RIGHT = { x: 66.77, y: 11.06 }
const LEFT_CTRL = { x: 0, y: 74 }
const LEFT_JOIN_CTRL = { x: 2.87, y: 61.03 }
const RIGHT_JOIN_CTRL = { x: 61.03, y: 2.87 }
const RIGHT_CTRL = { x: 74, y: 0 }
const VIEWPORT_MARGIN = 8
const ANCHOR_GAP = 14

const store = useProfileModalStore()
const members = useMembersStore()

const loading = ref(false)
const error = ref('')
const profile = ref<PublicProfile | null>(null)
const root = ref<HTMLElement | null>(null)
const card = ref<HTMLElement | null>(null)
const cardHeight = ref(CARD_MIN_HEIGHT)
const position = ref({ left: 24, top: 24 })
let resizeObserver: ResizeObserver | null = null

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
  return date.toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

const cardPath = computed(() => {
  const h = Math.max(cardHeight.value, CARD_MIN_HEIGHT)
  const c = CORNER_RADIUS
  return [
    `M ${TOP_EDGE_START} 0`,
    `L ${CARD_WIDTH - c} 0`,
    `Q ${CARD_WIDTH} 0 ${CARD_WIDTH} ${c}`,
    `L ${CARD_WIDTH} ${h - c}`,
    `Q ${CARD_WIDTH} ${h} ${CARD_WIDTH - c} ${h}`,
    `L ${c} ${h}`,
    `Q 0 ${h} 0 ${h - c}`,
    `L 0 ${LEFT_EDGE_END}`,
    `C ${LEFT_CTRL.x} ${LEFT_CTRL.y} ${LEFT_JOIN_CTRL.x} ${LEFT_JOIN_CTRL.y} ${SHOULDER_LEFT.x} ${SHOULDER_LEFT.y}`,
    `A ${NOTCH_RADIUS} ${NOTCH_RADIUS} 0 0 0 ${SHOULDER_RIGHT.x} ${SHOULDER_RIGHT.y}`,
    `C ${RIGHT_JOIN_CTRL.x} ${RIGHT_JOIN_CTRL.y} ${RIGHT_CTRL.x} ${RIGHT_CTRL.y} ${TOP_EDGE_START} 0`,
    'Z',
  ].join(' ')
})

function updatePosition() {
  if (typeof window === 'undefined') return
  const anchor = store.target?.anchor
  const height = Math.max(cardHeight.value, CARD_MIN_HEIGHT)
  let left: number
  let top: number
  if (anchor) {
    left = anchor.left
    top = anchor.top + anchor.height + ANCHOR_GAP
    if (top + height > window.innerHeight - VIEWPORT_MARGIN) {
      const above = anchor.top - height - ANCHOR_GAP
      top =
        above >= VIEWPORT_MARGIN
          ? above
          : Math.max(VIEWPORT_MARGIN, window.innerHeight - height - VIEWPORT_MARGIN)
    }
  } else {
    left = window.innerWidth / 2 - CARD_WIDTH / 2
    top = window.innerHeight / 2 - height / 2
  }
  left = Math.max(VIEWPORT_MARGIN, Math.min(left, window.innerWidth - CARD_WIDTH - VIEWPORT_MARGIN))
  top = Math.max(VIEWPORT_MARGIN, Math.min(top, window.innerHeight - height - VIEWPORT_MARGIN))
  position.value = { left, top }
}

function onPointerDown(event: PointerEvent) {
  if (!store.open) return
  const target = event.target as Node | null
  if (target && root.value?.contains(target)) return
  store.closeProfile()
}

function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape' && store.open) {
    store.closeProfile()
  }
}

async function refreshProfile(identifier: string) {
  loading.value = true
  error.value = ''
  profile.value = null
  try {
    const res = await profileService.get(identifier)
    if (store.target?.identifier !== identifier) return
    if (res.success) profile.value = res.body
    else error.value = res.message || 'Perfil não encontrado'
  } catch {
    if (store.target?.identifier === identifier) {
      error.value = 'Não foi possível carregar o perfil'
    }
  } finally {
    if (store.target?.identifier === identifier) loading.value = false
  }
}

watch(
  [() => store.open, () => store.target?.identifier],
  async ([isOpen, identifier]) => {
    if (!isOpen || !identifier) return
    await nextTick()
    updatePosition()
    if (card.value) {
      cardHeight.value = Math.max(card.value.scrollHeight, CARD_MIN_HEIGHT)
      resizeObserver?.disconnect()
      resizeObserver = new ResizeObserver(() => {
        if (card.value) cardHeight.value = Math.max(card.value.scrollHeight, CARD_MIN_HEIGHT)
        updatePosition()
      })
      resizeObserver.observe(card.value)
    }
    await refreshProfile(identifier)
  },
  { immediate: true },
)

watch(cardHeight, () => {
  if (store.open) updatePosition()
})

function bindGlobalListeners(active: boolean) {
  if (typeof document === 'undefined') return
  if (active) {
    document.addEventListener('pointerdown', onPointerDown, true)
    document.addEventListener('keydown', onKeydown)
    window.addEventListener('resize', updatePosition)
  } else {
    document.removeEventListener('pointerdown', onPointerDown, true)
    document.removeEventListener('keydown', onKeydown)
    window.removeEventListener('resize', updatePosition)
    resizeObserver?.disconnect()
    resizeObserver = null
  }
}

watch(
  () => store.open,
  (isOpen) => {
    if (isOpen) {
      void nextTick(() => bindGlobalListeners(true))
    } else {
      bindGlobalListeners(false)
    }
  },
  { immediate: true },
)

onBeforeUnmount(() => {
  bindGlobalListeners(false)
})
</script>

<template>
  <Transition name="profile-pop">
    <div
      v-if="store.open"
      ref="root"
      class="fixed z-[100] w-80 select-text"
      :style="{ left: `${position.left}px`, top: `${position.top}px` }"
      role="dialog"
      aria-label="Perfil do usuário"
      @pointerdown.stop
    >
      <div
        class="pointer-events-none absolute z-[5] rounded-full"
        style="
          left: -22px;
          top: -22px;
          width: 112px;
          height: 112px;
          backdrop-filter: blur(10px) saturate(1.15);
          -webkit-backdrop-filter: blur(10px) saturate(1.15);
          background: radial-gradient(
            circle at center,
            color-mix(in oklch, var(--background) 24%, transparent) 0%,
            color-mix(in oklch, var(--background) 24%, transparent) 72%,
            transparent 100%
          );
          mask-image: radial-gradient(circle at center, #000 0%, #000 74%, transparent 100%);
          -webkit-mask-image: radial-gradient(circle at center, #000 0%, #000 74%, transparent 100%);
        "
        aria-hidden="true"
      />
      <div
        class="absolute z-20 h-16 w-16 rounded-full shadow-lg ring-1 ring-black/5"
        :style="{ left: '2px', top: '2px' }"
      >
        <Avatar
          :src="avatarUrl ?? undefined"
          :fallback="displayName.slice(0, 2).toUpperCase()"
          class="h-16 w-16 text-lg"
        />
        <span
          v-if="presence"
          class="border-popover absolute -right-0.5 -bottom-0.5 h-3.5 w-3.5 rounded-full border-2"
          :class="{
            'bg-presence-online': presence === 'online',
            'bg-presence-idle': presence === 'idle',
            'bg-presence-dnd': presence === 'dnd',
            'bg-presence-offline': presence === 'offline',
          }"
          :title="PRESENCE_LABEL[presence]"
          :aria-label="PRESENCE_LABEL[presence]"
        />
      </div>

      <div class="relative z-10" style="filter: drop-shadow(0 10px 22px rgb(0 0 0 / 0.16))">
        <div
          ref="card"
          class="bg-popover text-popover-foreground relative overflow-hidden"
          :style="{ clipPath: `path('${cardPath}')` }"
        >
          <div class="flex min-h-[170px] flex-col">
            <div class="pr-4 pt-3 pl-24">
              <h3
                class="text-foreground truncate text-sm font-bold"
                :style="{ color: userColor(member?.id || username || displayName, color) }"
              >
                {{ displayName }}
              </h3>
              <p v-if="username" class="text-muted-foreground flex items-center gap-0.5 text-[11px]">
                <AtSign class="h-3 w-3" />
                <span class="truncate">{{ username }}</span>
              </p>
            </div>

            <div class="space-y-2 px-4 pt-11 pb-3.5">
              <div class="flex flex-wrap items-center gap-1.5">
                <Badge v-if="roleLabel" variant="secondary">{{ roleLabel }}</Badge>
                <span
                  v-if="presence"
                  class="text-muted-foreground text-[11px] font-medium"
                >
                  {{ PRESENCE_LABEL[presence] }}
                </span>
                <Loader2
                  v-if="loading"
                  class="text-muted-foreground h-3 w-3 animate-spin"
                  aria-label="Carregando perfil"
                />
              </div>

              <p
                v-if="bio"
                class="text-foreground/85 line-clamp-3 text-xs leading-relaxed break-words whitespace-pre-wrap"
              >
                {{ bio }}
              </p>
              <p v-else-if="error && !member && !store.target?.name" class="text-muted-foreground text-xs italic">
                Perfil não encontrado.
              </p>
              <p v-else-if="!loading" class="text-muted-foreground text-xs italic">Sem bio.</p>

              <p
                v-if="memberSince"
                class="text-muted-foreground flex items-center gap-1 text-[10px]"
              >
                <CalendarDays class="h-3 w-3" />
                Membro desde {{ memberSince }}
              </p>
            </div>
          </div>
        </div>

        <svg
          class="pointer-events-none absolute top-0 left-0"
          :width="CARD_WIDTH"
          :height="cardHeight"
          aria-hidden="true"
        >
          <path
            :d="cardPath"
            fill="none"
            stroke="var(--border)"
            stroke-width="1"
            vector-effect="non-scaling-stroke"
          />
        </svg>
      </div>
    </div>
  </Transition>
</template>

<style scoped>
.profile-pop-enter-active,
.profile-pop-leave-active {
  transition:
    opacity 150ms ease,
    transform 190ms cubic-bezier(0.22, 1, 0.36, 1);
  transform-origin: top left;
}

.profile-pop-enter-from,
.profile-pop-leave-to {
  opacity: 0;
  transform: translateY(-4px) scale(0.96);
}

@media (prefers-reduced-motion: reduce) {
  .profile-pop-enter-active,
  .profile-pop-leave-active {
    transition-duration: 1ms;
  }
}
</style>
