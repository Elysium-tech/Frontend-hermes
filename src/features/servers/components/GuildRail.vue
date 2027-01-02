<script setup lang="ts">
import { ref } from 'vue'
import { Plus } from '@lucide/vue'
import { RouterLink } from 'vue-router'
import type { Guild } from '@/features/servers/types/server.schema'
import HermesMark from '@/shared/components/HermesMark.vue'
import { resolveMediaUrl } from '@/features/chat/services/audio-media'
import { cn } from '@/shared/utils/cn'

defineProps<{ guilds: Guild[]; activeGuildId: string }>()
const emit = defineEmits<{
  (e: 'select', id: string): void
  (e: 'create'): void
  (e: 'contextmenu', id: string, event: MouseEvent): void
}>()

const failedIconByUrl = ref<Record<string, boolean>>({})

function markIconFailed(url: string) {
  failedIconByUrl.value = { ...failedIconByUrl.value, [url]: true }
}
</script>

<template>
  <nav
    class="bg-card border-border flex w-16 shrink-0 flex-col items-center gap-2 overflow-y-auto border-r py-3 scrollbar-thin md:w-[72px]"
    aria-label="Servidores"
  >
    <RouterLink
      to="/servers"
      class="focus-brand flex h-11 w-11 items-center justify-center rounded-2xl bg-brand text-brand-foreground md:h-12 md:w-12"
      aria-label="Hermes, início"
    >
      <HermesMark class="h-5 w-auto text-brand-foreground md:h-6" />
    </RouterLink>

    <div class="bg-border h-px w-8" />

    <p v-if="!guilds.length" class="text-muted-foreground px-1 text-center text-[10px]">
      Sem servidores
    </p>

    <button
      v-for="guild in guilds"
      :key="guild.id"
      type="button"
      :title="guild.name"
      :aria-label="guild.name"
      :aria-current="guild.id === activeGuildId ? 'true' : undefined"
      :class="
        cn(
          'focus-brand text-muted-foreground group relative flex h-11 w-11 items-center justify-center overflow-hidden rounded-full bg-muted text-sm font-bold motion-control hover:rounded-2xl hover:bg-accent hover:text-accent-foreground md:h-12 md:w-12',
          guild.id === activeGuildId && 'rounded-2xl bg-accent text-accent-foreground',
        )
      "
      @click="emit('select', guild.id)"
      @contextmenu.prevent="emit('contextmenu', guild.id, $event)"
    >
      <span
        v-if="guild.id === activeGuildId"
        class="bg-brand absolute left-0 z-10 h-6 w-1 rounded-r-full"
      />
      <img
        v-if="guild.iconUrl && !failedIconByUrl[guild.iconUrl]"
        :src="resolveMediaUrl(guild.iconUrl)"
        :alt="guild.name"
        class="h-full w-full object-cover"
        @error="markIconFailed(guild.iconUrl)"
      />
      <span v-else>{{ guild.short }}</span>
    </button>

    <button
      type="button"
      title="Criar servidor"
      aria-label="Criar servidor"
      class="focus-brand text-muted-foreground flex h-11 w-11 items-center justify-center rounded-full border border-dashed border-border motion-control hover:rounded-2xl hover:bg-accent hover:text-accent-foreground md:h-12 md:w-12"
      @click="emit('create')"
    >
      <Plus class="h-5 w-5" />
    </button>
  </nav>
</template>
