<script setup lang="ts">
import { RouterLink } from 'vue-router'
import ButtonLink from '@/shared/components/ui/ButtonLink.vue'
import HermesMark from '@/shared/components/HermesMark.vue'
</script>

<template>
  <section id="comecar" class="mx-auto max-w-6xl px-4 pb-16 sm:px-6">
    <div class="bg-brand text-brand-foreground relative overflow-hidden rounded-2xl p-8 sm:p-12 md:p-16">
      <div class="pointer-events-none absolute -right-10 -bottom-16 opacity-20">
        <HermesMark class="h-56 w-auto text-brand-foreground" />
      </div>
      <div class="relative max-w-xl">
        <h2 class="mb-3 text-brand-foreground">Sua comunidade já tem assunto. Falta o lugar.</h2>
        <p class="mb-6 max-w-md text-brand-foreground/80">
          Crie um servidor em menos de um minuto e convide quem você quer por perto.
        </p>
        <div class="flex flex-wrap items-center gap-3">
          <ButtonLink
            to="/register"
            size="lg"
            class="bg-brand-foreground text-brand hover:bg-brand-foreground/90"
          >
            Criar conta grátis
          </ButtonLink>
          <RouterLink
            to="/login"
            class="focus-brand rounded-lg px-2 py-1 text-sm font-semibold underline underline-offset-4"
          >
            Já tenho conta
          </RouterLink>
        </div>
      </div>
    </div>

    <footer class="text-muted-foreground mt-8 flex flex-col items-center justify-between gap-2 text-sm sm:flex-row">
      <span>Hermes 2026</span>
      <span>Vue, WebRTC e Socket.IO</span>
    </footer>
  </section>
</template>
