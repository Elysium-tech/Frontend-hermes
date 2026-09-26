<script setup lang="ts">
import { RouterLink } from 'vue-router'
import Button from '@/shared/components/ui/Button.vue'
import ThemeToggle from '@/shared/components/ThemeToggle.vue'
</script>

<template>
  <header class="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
    <RouterLink to="/" class="text-foreground flex items-center gap-2 text-xl font-bold">
      <span class="bg-primary text-primary-foreground flex h-8 w-8 items-center justify-center rounded-xl">H</span>
      Hermes
    </RouterLink>
    <nav class="text-muted-foreground hidden items-center gap-6 text-sm md:flex">
      <a href="#recursos" class="hover:text-foreground">Recursos</a>
      <a href="#comunidades" class="hover:text-foreground">Comunidades</a>
      <a href="#seguranca" class="hover:text-foreground">Segurança</a>
    </nav>
    <div class="flex items-center gap-2">
      <ThemeToggle />
      <RouterLink to="/servers/arcadium/midia">
        <Button variant="ghost" size="sm">Abrir app</Button>
      </RouterLink>
      <RouterLink to="/servers/arcadium/midia">
        <Button size="sm">Baixar Hermes</Button>
      </RouterLink>
    </div>
  </header>
</template>
