<script setup lang="ts">
import { RouterLink } from 'vue-router'
import { Hash, Volume2, Smile } from '@lucide/vue'
import Button from '@/shared/components/ui/Button.vue'
</script>

<template>
  <section class="relative overflow-hidden">
    <div class="relative mx-auto grid max-w-6xl gap-10 px-6 py-16 md:grid-cols-2 md:py-24">
      <div>
        <p class="bg-secondary text-secondary-foreground mb-4 inline-block rounded-full px-3 py-1 text-xs font-bold tracking-wide">
          HERMES — CONVERSE, JOGUE, CRIE
        </p>
        <h1 class="mb-4 text-5xl leading-[1.05] font-extrabold tracking-tight md:text-6xl">
          Onde sua comunidade vive.
        </h1>
        <p class="text-muted-foreground mb-8 max-w-md text-lg">
          Servidores, canais de voz e texto, bots e mídia — tudo em um lugar rápido e feito para gamers e criadores.
        </p>
        <div class="flex flex-wrap gap-3">
          <RouterLink to="/servers/arcadium/midia">
            <Button size="lg">Abrir o Arcadium</Button>
          </RouterLink>
          <RouterLink to="/servers/arcadium/midia">
            <Button variant="outline" size="lg">Ver demo ao vivo</Button>
          </RouterLink>
        </div>
        <div class="text-muted-foreground mt-8 flex items-center gap-4 text-sm">
          <span>12ms latência</span>
          <span>Moderação com bots</span>
          <span>Feito para comunidades</span>
        </div>
      </div>

      <!-- Mock preview -->
      <div class="bg-card border-border overflow-hidden rounded-2xl border shadow-2xl">
        <div class="border-border text-muted-foreground flex h-10 items-center gap-2 border-b px-4 text-xs">
          <Hash class="h-4 w-4" /> mídia
          <span class="ml-2 truncate">Corta pra mim Persival... Olha essas ibagens!</span>
        </div>
        <div class="flex">
          <div class="bg-muted/50 text-muted-foreground w-40 space-y-1 p-3 text-[13px]">
            <p class="px-1 text-[11px] font-bold">SERVIDOR</p>
            <p class="bg-accent text-accent-foreground rounded px-2 py-1"># regras</p>
            <p class="px-2 py-1"># avisos</p>
            <p class="px-2 py-1"># boas-vindas</p>
            <p class="mt-2 px-1 text-[11px] font-bold">HOME</p>
            <p class="bg-accent text-accent-foreground rounded px-2 py-1"># mídia</p>
            <p class="flex items-center gap-1 px-2 py-1"><Volume2 class="h-3 w-3" /> Discussões</p>
          </div>
          <div class="flex-1 space-y-3 p-4">
            <div class="overflow-hidden rounded-lg border border-border">
              <img src="https://images.unsplash.com/photo-1580327344181-c1163234e5a0?q=80&w=800&auto=format&fit=crop" alt="preview" class="h-36 w-full object-cover" />
            </div>
            <div class="flex gap-2">
              <div class="bg-muted text-muted-foreground flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold">MC</div>
              <div>
                <p class="text-foreground text-sm font-semibold">Monkey Coffee <span class="text-muted-foreground ml-1 text-[11px]">Ontem às 21:15</span></p>
                <p class="text-muted-foreground text-sm">hytale top</p>
              </div>
            </div>
            <div class="flex gap-2">
              <div class="bg-muted text-muted-foreground flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold">JO</div>
              <div>
                <p class="text-foreground text-sm font-semibold">João <span class="text-muted-foreground ml-1 text-[11px]">11:31</span></p>
                <p class="text-muted-foreground text-sm">capítulo 1 do modo aventura em outubro</p>
              </div>
            </div>
            <div class="bg-muted text-muted-foreground flex items-center gap-2 rounded-lg px-3 py-2 text-sm">
              <Smile class="h-4 w-4" /> Conversar em #mídia
            </div>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>
