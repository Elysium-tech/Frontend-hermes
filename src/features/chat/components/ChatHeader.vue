<script setup lang="ts">
import { Hash, Bell, Pin, Users, Phone } from '@lucide/vue'
import ThemeToggle from '@/shared/components/ThemeToggle.vue'
import Input from '@/shared/components/ui/Input.vue'

defineProps<{ channelName: string; topic?: string }>()
const emit = defineEmits<{ (e: 'toggle-members'): void; (e: 'start-call'): void }>()
</script>

<template>
  <header class="bg-background border-border flex h-12 shrink-0 items-center gap-2 border-b px-4">
    <Hash class="text-muted-foreground h-5 w-5" />
    <span class="text-foreground text-[15px] font-bold">{{ channelName }}</span>
    <span class="text-muted-foreground border-border ml-2 hidden truncate border-l pl-3 text-[13px] xl:block">{{ topic }}</span>
    <div class="text-muted-foreground ml-auto flex items-center gap-1">
      <Bell class="hover:text-foreground h-5 w-5 cursor-pointer" />
      <Pin class="hover:text-foreground h-5 w-5 cursor-pointer" />
      <button class="hover:text-foreground cursor-pointer" aria-label="Iniciar chamada" @click="emit('start-call')">
        <Phone class="h-5 w-5" />
      </button>
      <button class="hover:text-foreground cursor-pointer" @click="emit('toggle-members')">
        <Users class="h-5 w-5" />
      </button>
      <ThemeToggle />
      <Input placeholder="Buscar" class="bg-muted border-transparent hidden w-36 md:flex" />
    </div>
  </header>
</template>
