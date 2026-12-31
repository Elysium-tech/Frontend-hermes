<script setup lang="ts">
import { computed, ref } from 'vue'
import { Eye, EyeOff, Maximize2, MonitorUp, Volume2, VolumeX, X } from '@lucide/vue'
import { onClickOutside } from '@vueuse/core'
import Avatar from '@/shared/components/ui/Avatar.vue'
import StreamVideo from '@/features/calls/components/StreamVideo.vue'
import { useCallStore, type CallAudioSource } from '@/features/calls/state/useCallStore'
import { vTooltip } from '@/shared/components/ui/tooltip'
import { userColor } from '@/shared/utils/user-color'

const props = defineProps<{
  userId: string
  name?: string
  stream?: MediaStream | null
  screenStream?: MediaStream | null
  speaking?: boolean
  sharing?: boolean
  color?: string | null
}>()

const emit = defineEmits<{ (e: 'focus-share', userId: string): void }>()

const showDualScreen = computed(() =>
  Boolean(props.sharing && props.screenStream?.getVideoTracks().length),
)
const hasCameraVideo = computed(() => Boolean(props.stream?.getVideoTracks().length))

const call = useCallStore()
const tile = ref<HTMLElement | null>(null)
const showAudio = ref(false)
const showFaceCam = ref(false)

onClickOutside(tile, () => {
  if (showAudio.value) showAudio.value = false
})

function label() {
  return props.name ?? props.userId.slice(0, 8)
}

function displayColor() {
  return userColor(props.userId || label(), props.color)
}

const pref = computed(() => call.audioPref(props.userId))
const hasPresentationAudio = computed(
  () => Boolean(props.sharing) && call.hasPresentationAudio(props.userId),
)
const micMuted = computed(() => pref.value.micMuted || pref.value.micVolume <= 0)
const presentationMuted = computed(
  () => pref.value.presentationMuted || pref.value.presentationVolume <= 0,
)

function onVolume(source: CallAudioSource, event: Event) {
  const value = Number((event.target as HTMLInputElement).value)
  if (!Number.isFinite(value)) return
  call.setUserVolume(props.userId, source, value / 100)
}
</script>

<template>
  <div
    ref="tile"
    class="relative rounded-xl transition-all duration-300 ease-out"
    :class="
      speaking
        ? 'ring-2 ring-emerald-400 shadow-[0_0_24px_-6px_rgba(52,211,153,0.55)]'
        : 'ring-1 ring-white/10'
    "
  >
    <div class="relative overflow-hidden rounded-xl bg-neutral-900">
      <template v-if="showDualScreen">
        <StreamVideo
          :stream="screenStream"
          muted
          class="aspect-video w-full bg-black object-contain"
        />
        <div
          v-if="hasCameraVideo && showFaceCam"
          class="absolute right-2 bottom-12 z-10 w-24 overflow-hidden rounded-lg bg-neutral-900 shadow-2xl ring-1 ring-white/25 sm:w-28"
        >
          <StreamVideo :stream="stream" muted class="aspect-video w-full object-cover" />
        </div>
      </template>
      <template v-else>
        <StreamVideo
          :stream="stream"
          muted
          class="aspect-video w-full object-cover"
          :class="!stream && 'opacity-0'"
        />
        <div v-if="!stream" class="absolute inset-0 flex flex-col items-center justify-center gap-2">
          <Avatar :fallback="label().slice(0, 2).toUpperCase()" class="h-16 w-16 text-lg" />
          <p class="text-sm font-semibold" :style="{ color: displayColor() }">
            {{ label() }}
          </p>
        </div>
      </template>

      <div
        class="absolute bottom-2 left-2 flex max-w-[calc(100%-3.75rem)] items-center gap-2 rounded-md bg-black/60 px-2 py-1 text-xs"
      >
        <VolumeX v-if="micMuted" class="h-3.5 w-3.5 shrink-0 text-red-300" />
        <span class="truncate font-semibold" :style="{ color: displayColor() }">
          {{ label() }}
        </span>
      </div>

      <span
        v-if="sharing"
        class="absolute top-2 left-2 inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2 py-1 text-[11px] font-semibold text-emerald-300"
      >
        <MonitorUp class="h-3.5 w-3.5" />
        Apresentando
      </span>

      <button
        v-if="showDualScreen && hasCameraVideo"
        type="button"
        class="focus-brand absolute top-2 right-11 flex h-8 w-8 items-center justify-center rounded-lg bg-black/60 text-white transition hover:bg-black/80"
        :class="showFaceCam && 'text-emerald-300'"
        :aria-label="showFaceCam ? `Ocultar câmera de ${label()}` : `Mostrar câmera de ${label()}`"
        :aria-pressed="showFaceCam"
        v-tooltip="showFaceCam ? 'Ocultar câmera' : 'Mostrar câmera'"
        @click.stop="showFaceCam = !showFaceCam"
      >
        <EyeOff v-if="showFaceCam" class="h-4 w-4" />
        <Eye v-else class="h-4 w-4" />
      </button>

      <button
        v-if="sharing"
        type="button"
        class="focus-brand absolute top-2 right-2 flex h-8 w-8 items-center justify-center rounded-lg bg-black/60 text-white transition-all duration-200 ease-out hover:scale-110 hover:bg-black/80 active:scale-90"
        :aria-label="`Ver tela de ${label()} em tela cheia`"
        v-tooltip="`Focar tela de ${label()}`"
        @click="emit('focus-share', userId)"
      >
        <Maximize2 class="h-4 w-4" />
      </button>

      <button
        type="button"
        class="focus-brand absolute right-2 bottom-2 flex h-8 w-8 items-center justify-center rounded-lg bg-black/60 text-white transition-all duration-200 ease-out hover:scale-110 hover:bg-black/80 active:scale-90"
        :class="showAudio && 'bg-black/85'"
        :aria-label="`Controle de áudio de ${label()} (só para você)`"
        :aria-expanded="showAudio"
        v-tooltip="`Áudio de ${label()} · só para você`"
        @click.stop="showAudio = !showAudio"
      >
        <VolumeX v-if="micMuted" class="h-4 w-4 text-red-300" />
        <Volume2 v-else class="h-4 w-4" />
      </button>
    </div>

    <Transition name="audio-popover">
      <div
        v-if="showAudio"
        class="absolute right-2 bottom-12 z-30 w-64 rounded-xl border border-white/10 bg-neutral-950/95 p-3 text-white shadow-2xl"
        role="group"
        :aria-label="`Áudio de ${label()}`"
        @click.stop
      >
      <div class="flex items-center justify-between gap-2">
        <p class="text-[11px] font-bold tracking-wide text-neutral-400 uppercase">
          Áudio só para você
        </p>
        <button
          type="button"
          class="focus-brand flex h-6 w-6 items-center justify-center rounded-md text-neutral-400 hover:bg-white/10 hover:text-white"
          aria-label="Fechar controle de áudio"
          @click="showAudio = false"
        >
          <X class="h-3.5 w-3.5" />
        </button>
      </div>

      <div class="mt-3 space-y-3">
        <div>
          <div class="flex items-center justify-between gap-2">
            <span class="truncate text-xs font-semibold">Voz de {{ label() }}</span>
            <div class="flex shrink-0 items-center gap-1.5">
              <span class="text-[10px] text-neutral-400 tabular-nums">
                {{ micMuted ? 'Mudo' : `${Math.round(pref.micVolume * 100)}%` }}
              </span>
              <button
                type="button"
                class="focus-brand flex h-7 w-7 items-center justify-center rounded-md text-neutral-300 hover:bg-white/10 hover:text-white"
                :aria-label="micMuted ? `Reativar áudio de ${label()}` : `Silenciar áudio de ${label()}`"
                v-tooltip="micMuted ? 'Reativar para mim' : 'Silenciar para mim'"
                @click="call.toggleUserMuted(userId, 'mic')"
              >
                <VolumeX v-if="micMuted" class="h-4 w-4 text-red-300" />
                <Volume2 v-else class="h-4 w-4" />
              </button>
            </div>
          </div>
          <input
            type="range"
            min="0"
            max="100"
            step="1"
            :value="Math.round(pref.micVolume * 100)"
            :aria-label="`Volume da voz de ${label()} (só para você)`"
            class="mt-1 w-full cursor-pointer accent-emerald-400"
            @input="onVolume('mic', $event)"
          />
        </div>

        <div v-if="hasPresentationAudio">
          <div class="flex items-center justify-between gap-2">
            <span class="truncate text-xs font-semibold">Apresentação</span>
            <div class="flex shrink-0 items-center gap-1.5">
              <span class="text-[10px] text-neutral-400 tabular-nums">
                {{ presentationMuted ? 'Mudo' : `${Math.round(pref.presentationVolume * 100)}%` }}
              </span>
              <button
                type="button"
                class="focus-brand flex h-7 w-7 items-center justify-center rounded-md text-neutral-300 hover:bg-white/10 hover:text-white"
                :aria-label="
                  presentationMuted
                    ? `Reativar áudio da apresentação de ${label()}`
                    : `Silenciar áudio da apresentação de ${label()}`
                "
                v-tooltip="presentationMuted ? 'Reativar para mim' : 'Silenciar para mim'"
                @click="call.toggleUserMuted(userId, 'presentation')"
              >
                <VolumeX v-if="presentationMuted" class="h-4 w-4 text-red-300" />
                <Volume2 v-else class="h-4 w-4" />
              </button>
            </div>
          </div>
          <input
            type="range"
            min="0"
            max="100"
            step="1"
            :value="Math.round(pref.presentationVolume * 100)"
            :aria-label="`Volume da apresentação de ${label()} (só para você)`"
            class="mt-1 w-full cursor-pointer accent-emerald-400"
            @input="onVolume('presentation', $event)"
          />
        </div>
        <p v-else-if="sharing" class="text-[10px] leading-snug text-neutral-500">
          A apresentação de {{ label() }} está sem áudio.
        </p>
      </div>

      <p class="mt-2 text-[10px] text-neutral-500">Afeta apenas o seu dispositivo.</p>
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.audio-popover-enter-active,
.audio-popover-leave-active {
  transition:
    opacity 180ms ease,
    transform 220ms cubic-bezier(0.22, 1, 0.36, 1);
  transform-origin: bottom right;
}

.audio-popover-enter-from,
.audio-popover-leave-to {
  opacity: 0;
  transform: translateY(8px) scale(0.94);
}

@media (prefers-reduced-motion: reduce) {
  .audio-popover-enter-active,
  .audio-popover-leave-active {
    transition-duration: 1ms;
  }
}
</style>
