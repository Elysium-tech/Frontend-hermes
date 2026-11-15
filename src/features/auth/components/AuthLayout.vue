<script setup lang="ts">
import { RouterLink } from 'vue-router'
import { MessagesSquare, ShieldCheck, Video } from '@lucide/vue'
import ThemeToggle from '@/shared/components/ThemeToggle.vue'
import HermesLogo from '@/shared/components/HermesLogo.vue'

defineProps<{ title: string; subtitle: string }>()

const highlights = [
  { icon: MessagesSquare, text: 'Canais de texto com histórico e mensagens em tempo real.' },
  { icon: Video, text: 'Chamadas de voz e vídeo direto no navegador.' },
  { icon: ShieldCheck, text: 'Servidores privados, acessíveis só por convite.' },
]
</script>

<template>
  <div class="bg-background text-foreground grid min-h-screen md:grid-cols-2">
    <div class="bg-card border-border hidden flex-col justify-between border-r p-10 md:flex">
      <RouterLink to="/" class="focus-brand w-fit rounded-lg" aria-label="Hermes, início">
        <HermesLogo size="lg" />
      </RouterLink>

      <div class="max-w-md">
        <h2 class="mb-3 text-4xl font-extrabold tracking-tight">Onde sua comunidade vive.</h2>
        <p class="text-muted-foreground mb-8">
          Entre para continuar a conversa nos seus servidores e canais.
        </p>
        <ul class="space-y-3">
          <li v-for="item in highlights" :key="item.text" class="flex items-start gap-3">
            <span class="bg-brand-soft text-brand-text mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg">
              <component :is="item.icon" class="h-4 w-4" />
            </span>
            <span class="text-muted-foreground text-sm">{{ item.text }}</span>
          </li>
        </ul>
      </div>

      <p class="text-muted-foreground text-sm">Hermes 2026</p>
    </div>

    <div class="relative flex items-center justify-center px-4 py-10 sm:px-6">
      <div class="absolute top-4 right-4 md:top-6 md:right-6">
        <ThemeToggle />
      </div>
      <div class="w-full max-w-md">
        <RouterLink to="/" class="focus-brand mb-8 flex w-fit items-center rounded-lg md:hidden" aria-label="Hermes, início">
          <HermesLogo />
        </RouterLink>
        <h1 class="mb-2 text-3xl font-extrabold tracking-tight">{{ title }}</h1>
        <p class="text-muted-foreground mb-6">{{ subtitle }}</p>
        <slot />
      </div>
    </div>
  </div>
</template>
