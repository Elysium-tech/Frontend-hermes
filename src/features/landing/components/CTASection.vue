<script setup lang="ts">
import { RouterLink } from 'vue-router'
import Button from '@/shared/components/ui/Button.vue'
</script>

<template>
  <section class="mx-auto max-w-6xl px-6 pb-20">
    <div class="bg-primary text-primary-foreground relative overflow-hidden rounded-2xl p-10 text-center md:p-16">
      <h2 class="mb-3">Pronto para entrar no Arcadium?</h2>
      <p class="mx-auto mb-6 max-w-md opacity-70">Explore a tela de grupos com canais, chat e lista de membros — 100% mockada.</p>
      <RouterLink to="/servers/arcadium/midia">
        <Button variant="secondary" size="lg">Entrar no servidor demo</Button>
      </RouterLink>
    </div>
    <footer class="text-muted-foreground mt-10 flex flex-col items-center justify-between gap-3 text-sm md:flex-row">
      <span>Hermes © 2026 — clone educacional estilo Discord</span>
      <span>Vue + shadcn-vue + Tailwind + Zod + Axios + VueUse</span>
    </footer>
  </section>
</template>
