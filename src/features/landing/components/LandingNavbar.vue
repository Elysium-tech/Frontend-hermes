<script setup lang="ts">
import { RouterLink } from 'vue-router'
import ButtonLink from '@/shared/components/ui/ButtonLink.vue'
import ThemeToggle from '@/shared/components/ThemeToggle.vue'
import HermesLogo from '@/shared/components/HermesLogo.vue'
</script>

<template>
  <header class="border-border/60 bg-background/80 sticky top-0 z-40 border-b backdrop-blur">
    <div class="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
      <RouterLink to="/" class="focus-brand rounded-lg" aria-label="Hermes, início">
        <HermesLogo />
      </RouterLink>

      <nav class="text-muted-foreground hidden items-center gap-6 text-sm md:flex" aria-label="Principal">
        <a href="#recursos" class="hover:text-foreground transition-colors">Recursos</a>
        <a href="#comecar" class="hover:text-foreground transition-colors">Começar</a>
      </nav>

      <div class="flex items-center gap-1.5">
        <ThemeToggle />
        <ButtonLink to="/login" variant="ghost" size="sm">Entrar</ButtonLink>
        <ButtonLink to="/register" size="sm">Criar conta</ButtonLink>
      </div>
    </div>
  </header>
</template>
