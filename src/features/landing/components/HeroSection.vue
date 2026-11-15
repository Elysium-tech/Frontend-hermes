<script setup lang="ts">
import { Check, Hash, Phone, Volume2 } from '@lucide/vue'
import ButtonLink from '@/shared/components/ui/ButtonLink.vue'
import HermesMark from '@/shared/components/HermesMark.vue'
</script>

<template>
  <section class="relative overflow-hidden">
    <div
      class="bg-brand/10 pointer-events-none absolute -top-40 left-1/2 h-96 w-[42rem] -translate-x-1/2 rounded-full blur-3xl"
    />
    <div class="relative mx-auto grid max-w-6xl items-center gap-12 px-4 py-14 sm:px-6 md:grid-cols-2 md:py-24">
      <div>
        <p class="bg-brand-soft text-brand-text mb-5 inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-bold">
          <span class="bg-presence-online h-1.5 w-1.5 rounded-full" />
          Texto, voz e vídeo no mesmo lugar
        </p>
        <h1 class="mb-4 text-4xl leading-[1.05] font-extrabold tracking-tight sm:text-5xl md:text-6xl">
          Onde sua comunidade vive.
        </h1>
        <p class="text-muted-foreground mb-8 max-w-md text-lg">
          Crie servidores, organize canais e converse por texto, voz e vídeo. Tudo no navegador,
          sem instalar nada.
        </p>
        <div class="flex flex-wrap gap-3">
          <ButtonLink to="/register" size="lg">Criar conta grátis</ButtonLink>
          <ButtonLink to="/login" variant="outline" size="lg">Já tenho conta</ButtonLink>
        </div>
        <ul class="text-muted-foreground mt-8 flex flex-wrap gap-x-5 gap-y-2 text-sm">
          <li class="flex items-center gap-1.5">
            <Check class="text-brand-text h-4 w-4" />
            Conversas em tempo real
          </li>
          <li class="flex items-center gap-1.5">
            <Check class="text-brand-text h-4 w-4" />
            Chamadas no navegador
          </li>
          <li class="flex items-center gap-1.5">
            <Check class="text-brand-text h-4 w-4" />
            Tema claro e escuro
          </li>
        </ul>
      </div>

      <div class="border-border bg-card overflow-hidden rounded-2xl border shadow-2xl">
        <div class="border-border flex h-11 items-center gap-2 border-b px-4">
          <span class="bg-brand flex h-6 w-6 items-center justify-center rounded-lg">
            <HermesMark class="h-3 w-auto text-brand-foreground" />
          </span>
          <span class="text-muted-foreground text-xs font-semibold">Clã do Café</span>
          <span class="text-muted-foreground ml-auto text-[11px]">3 pessoas online</span>
        </div>
        <div class="flex">
          <div class="border-border bg-muted/40 text-muted-foreground hidden w-36 shrink-0 space-y-1 border-r p-3 text-[13px] sm:block">
            <p class="px-1 text-[10px] font-bold tracking-wide uppercase">Canais</p>
            <p class="bg-accent text-accent-foreground flex items-center gap-1 rounded-md px-2 py-1">
              <Hash class="h-3 w-3" /> geral
            </p>
            <p class="flex items-center gap-1 px-2 py-1">
              <Hash class="h-3 w-3" /> projetos
            </p>
            <p class="flex items-center gap-1 px-2 py-1">
              <Volume2 class="h-3 w-3" /> café
            </p>
            <p class="text-brand-text mt-2 flex items-center gap-1 px-2 py-1 text-[11px] font-semibold">
              <Phone class="h-3 w-3" /> 2 na chamada
            </p>
          </div>
          <div class="min-w-0 flex-1 space-y-3 p-4">
            <div class="flex gap-2">
              <div class="bg-brand text-brand-foreground flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold">
                AC
              </div>
              <div class="min-w-0">
                <p class="text-foreground text-sm font-semibold">
                  Aline
                  <span class="text-muted-foreground ml-1 text-[10px] font-normal">09:42</span>
                </p>
                <p class="text-muted-foreground text-sm">Bom dia! O canal de voz já está aberto.</p>
              </div>
            </div>
            <div class="flex gap-2">
              <div class="bg-muted text-muted-foreground flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold">
                JO
              </div>
              <div class="min-w-0">
                <p class="text-foreground text-sm font-semibold">
                  João
                  <span class="text-muted-foreground ml-1 text-[10px] font-normal">09:43</span>
                </p>
                <p class="text-muted-foreground text-sm">Entrando. Alguém testou o compartilhamento de tela?</p>
              </div>
            </div>
            <div class="bg-muted text-muted-foreground flex items-center gap-2 rounded-lg px-3 py-2 text-sm">
              <Hash class="h-3.5 w-3.5" />
              Conversar em #geral
            </div>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>
