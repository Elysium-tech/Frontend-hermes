<script setup lang="ts">
import { RouterLink } from 'vue-router'
import ThemeToggle from '@/shared/components/ThemeToggle.vue'

defineProps<{ title: string; subtitle: string }>()
</script>

<template>
  <div class="bg-background text-foreground grid min-h-screen md:grid-cols-2">
    <div class="bg-card hidden flex-col justify-between border-r border-border p-10 md:flex">
      <RouterLink to="/" class="flex items-center gap-2 text-xl font-bold">
        <span class="bg-primary text-primary-foreground flex h-9 w-9 items-center justify-center rounded-xl">H</span>
        Hermes
      </RouterLink>
      <div>
        <p class="bg-secondary text-secondary-foreground mb-4 inline-block rounded-full px-3 py-1 text-xs font-bold tracking-wide">
          CONVERSE, JOGUE, CRIE
        </p>
        <h2 class="mb-3 text-4xl font-extrabold tracking-tight">Onde sua comunidade vive.</h2>
        <p class="text-muted-foreground max-w-md">
          Servidores, canais de voz e texto e mídia — entre para continuar a conversa no Arcadium.
        </p>
      </div>
      <p class="text-muted-foreground text-sm">Feito para gamers e criadores.</p>
    </div>

    <div class="relative flex items-center justify-center px-6 py-12">
      <div class="absolute top-4 right-4 md:top-6 md:right-6">
        <ThemeToggle />
      </div>
      <div class="w-full max-w-md">
        <RouterLink to="/" class="mb-6 flex items-center gap-2 text-lg font-bold md:hidden">
          <span class="bg-primary text-primary-foreground flex h-8 w-8 items-center justify-center rounded-xl">H</span>
          Hermes
        </RouterLink>
        <h1 class="mb-2 text-3xl font-extrabold tracking-tight">{{ title }}</h1>
        <p class="text-muted-foreground mb-6">{{ subtitle }}</p>
        <slot />
      </div>
    </div>
  </div>
</template>
