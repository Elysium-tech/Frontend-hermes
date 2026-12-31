<script setup lang="ts">
import { computed, type Component } from 'vue'
import { Bell, BellOff, Check, CircleDot, CircleOff, Clock3 } from '@lucide/vue'
import { cn } from '@/shared/utils/cn'
import { STATUS_OPTIONS, type BackendStatus } from '@/features/profile/types/profile.schema'
import {
  notificationSoundsEnabled,
  setNotificationSoundsEnabled,
} from '@/shared/services/sound-effects'

interface StatusMeta {
  icon: Component
  iconClass: string
  iconBg: string
  selectedClass: string
  checkClass: string
}

const STATUS_META: Record<BackendStatus, StatusMeta> = {
  ONLINE: {
    icon: CircleDot,
    iconClass: 'text-presence-online',
    iconBg: 'bg-presence-online/10',
    selectedClass:
      'border-presence-online/60 bg-presence-online/5 ring-1 ring-presence-online/20',
    checkClass: 'bg-presence-online text-background',
  },
  IDLE: {
    icon: Clock3,
    iconClass: 'text-presence-idle',
    iconBg: 'bg-presence-idle/10',
    selectedClass: 'border-presence-idle/60 bg-presence-idle/5 ring-1 ring-presence-idle/20',
    checkClass: 'bg-presence-idle text-background',
  },
  DO_NOT_DISTURB: {
    icon: BellOff,
    iconClass: 'text-presence-dnd',
    iconBg: 'bg-presence-dnd/10',
    selectedClass: 'border-presence-dnd/60 bg-presence-dnd/5 ring-1 ring-presence-dnd/20',
    checkClass: 'bg-presence-dnd text-background',
  },
  OFFLINE: {
    icon: CircleOff,
    iconClass: 'text-presence-offline',
    iconBg: 'bg-presence-offline/10',
    selectedClass:
      'border-presence-offline/60 bg-presence-offline/5 ring-1 ring-presence-offline/20',
    checkClass: 'bg-presence-offline text-background',
  },
}

const props = defineProps<{
  modelValue?: BackendStatus | string
  class?: string
  disabled?: boolean
}>()

const emit = defineEmits<{ (e: 'update:modelValue', v: BackendStatus): void }>()

function metaFor(status: string | undefined): StatusMeta {
  return STATUS_META[(status ?? 'OFFLINE') as BackendStatus] ?? STATUS_META.OFFLINE
}

const isDnd = computed(() => props.modelValue === 'DO_NOT_DISTURB')
const notificationSwitchOn = computed(() => notificationSoundsEnabled.value && !isDnd.value)
const notificationDisabled = computed(() => Boolean(props.disabled) || isDnd.value)

function toggleNotifications() {
  if (notificationDisabled.value) return
  setNotificationSoundsEnabled(!notificationSoundsEnabled.value)
}
</script>

<template>
  <div :class="cn('space-y-3', $props.class)">
    <div class="grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label="Status">
      <button
        v-for="option in STATUS_OPTIONS"
        :key="option.value"
        type="button"
        role="radio"
        :aria-checked="modelValue === option.value"
        :disabled="disabled"
        :class="
          cn(
            'focus-brand group relative flex items-start gap-3 rounded-xl border p-3 text-left transition-all duration-150',
            modelValue === option.value
              ? metaFor(option.value).selectedClass
              : 'border-border bg-background hover:border-foreground/15 hover:bg-accent/50',
            disabled && 'cursor-not-allowed opacity-60',
          )
        "
        @click="emit('update:modelValue', option.value)"
      >
        <span
          class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-transform duration-150 group-hover:scale-105"
          :class="[metaFor(option.value).iconBg, metaFor(option.value).iconClass]"
        >
          <component :is="metaFor(option.value).icon" class="h-[18px] w-[18px]" />
        </span>
        <span class="min-w-0 flex-1">
          <span class="flex items-center justify-between gap-2">
            <span class="text-foreground text-sm font-semibold">{{ option.label }}</span>
            <span
              v-if="modelValue === option.value"
              class="flex h-5 w-5 shrink-0 items-center justify-center rounded-full"
              :class="metaFor(option.value).checkClass"
            >
              <Check class="h-3 w-3" />
            </span>
          </span>
          <span class="text-muted-foreground mt-0.5 block text-[11px] leading-snug">
            {{ option.description }}
          </span>
        </span>
      </button>
    </div>

    <div
      class="border-border bg-muted/40 flex items-center justify-between gap-3 rounded-xl border px-3 py-2.5"
    >
      <div class="flex min-w-0 items-center gap-2.5">
        <span
          class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-colors"
          :class="
            isDnd
              ? 'bg-presence-dnd/10 text-presence-dnd'
              : notificationSwitchOn
                ? 'bg-primary/10 text-primary'
                : 'bg-muted text-muted-foreground'
          "
        >
          <BellOff v-if="isDnd || !notificationSoundsEnabled" class="h-4 w-4" />
          <Bell v-else class="h-4 w-4" />
        </span>
        <div class="min-w-0">
          <p class="text-foreground text-xs font-semibold">Sons de notificação</p>
          <p class="text-muted-foreground text-[11px] leading-snug">
            {{
              isDnd
                ? 'Silenciados enquanto o status for Não perturbar.'
                : notificationSoundsEnabled
                  ? 'Tocam ao receber novas mensagens.'
                  : 'Desativados para novas mensagens.'
            }}
          </p>
        </div>
      </div>

      <button
        type="button"
        role="switch"
        :aria-checked="notificationSwitchOn"
        :aria-label="
          notificationSwitchOn ? 'Desativar sons de notificação' : 'Ativar sons de notificação'
        "
        :disabled="notificationDisabled"
        class="focus-brand relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border border-transparent transition-colors disabled:cursor-not-allowed disabled:opacity-50"
        :class="notificationSwitchOn ? 'bg-primary' : 'bg-muted-foreground/30'"
        @click="toggleNotifications"
      >
        <span
          class="bg-background pointer-events-none inline-block h-5 w-5 rounded-full shadow-sm transition-transform"
          :class="notificationSwitchOn ? 'translate-x-[22px]' : 'translate-x-0.5'"
        />
      </button>
    </div>
  </div>
</template>
