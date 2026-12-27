<script setup lang="ts">
import { computed } from 'vue'
import { Phone } from '@lucide/vue'
import Modal from '@/shared/components/ui/Modal.vue'
import Button from '@/shared/components/ui/Button.vue'
import Badge from '@/shared/components/ui/Badge.vue'
import Avatar from '@/shared/components/ui/Avatar.vue'
import type { CallParticipant } from '@/features/calls/types/call.types'
import { userColor } from '@/shared/utils/user-color'

const props = defineProps<{
  open: boolean
  channelName?: string
  participants: CallParticipant[]
  error?: string
  entering?: boolean
}>()

const emit = defineEmits<{
  (e: 'close'): void
  (e: 'join'): void
}>()

const total = computed(() => props.participants.length)

function initials(participant: CallParticipant): string {
  return (participant.displayName || participant.username || '?').slice(0, 2).toUpperCase()
}
</script>

<template>
  <Modal
    :open="open"
    :title="`Chamada em #${channelName || 'canal'}`"
    description="Veja quem já está na chamada antes de entrar."
    @close="emit('close')"
  >
    <div class="space-y-4">
      <div class="border-border bg-muted/40 rounded-xl border p-3">
        <div class="mb-2 flex items-center justify-between gap-2">
          <p class="text-foreground flex items-center gap-2 text-sm font-semibold">
            <Phone class="text-brand h-4 w-4" />
            Na chamada
          </p>
          <Badge variant="secondary">{{ total }}</Badge>
        </div>

        <p v-if="!participants.length" class="text-muted-foreground py-2 text-sm">
          Ninguém está na chamada ainda. Seja a primeira pessoa a entrar.
        </p>
        <ul v-else class="max-h-56 space-y-1.5 overflow-y-auto scrollbar-thin">
          <li
            v-for="participant in participants"
            :key="participant.userId"
            class="flex items-center gap-2.5 rounded-lg px-1 py-1"
          >
            <Avatar
              :src="participant.avatarUrl ?? undefined"
              :fallback="initials(participant)"
              class="h-8 w-8 text-[11px]"
            />
            <span
              class="truncate text-sm font-semibold"
              :style="{ color: userColor(participant.userId || participant.username, participant.color) }"
            >
              {{ participant.displayName || participant.username || 'Participante' }}
            </span>
          </li>
        </ul>
      </div>

      <p class="text-muted-foreground text-xs">
        Ao entrar, você aparece para os participantes e pode usar microfone, câmera, tela cheia e o
        chat exclusivo da chamada.
      </p>
      <p v-if="error" class="text-destructive text-sm">{{ error }}</p>
    </div>

    <template #footer>
      <Button variant="outline" @click="emit('close')">Cancelar</Button>
      <Button :disabled="entering" @click="emit('join')">
        <Phone class="h-4 w-4" />
        {{ entering ? 'Entrando...' : 'Entrar na chamada' }}
      </Button>
    </template>
  </Modal>
</template>
