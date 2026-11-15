<script setup lang="ts">
import {
  Hash,
  Link2,
  MessagesSquare,
  MonitorSmartphone,
  MoonStar,
  Video,
} from '@lucide/vue'

const features = [
  {
    icon: MessagesSquare,
    title: 'Conversas em tempo real',
    description: 'Mensagens chegam na hora, com histórico por canal e indicação de quem está digitando.',
  },
  {
    icon: Video,
    title: 'Voz e vídeo',
    description: 'Entre em uma chamada direto do canal, com microfone, câmera e compartilhamento de tela.',
  },
  {
    icon: Hash,
    title: 'Servidores e canais',
    description: 'Separe assuntos em canais de texto e voz. Cada servidor tem o seu próprio espaço.',
  },
  {
    icon: Link2,
    title: 'Convites por link',
    description: 'Convide pessoas com um link. Quem aceitar entra nos canais do servidor de uma vez.',
  },
  {
    icon: MoonStar,
    title: 'Claro e escuro',
    description: 'O tema acompanha o seu sistema e pode ser trocado a qualquer momento.',
  },
  {
    icon: MonitorSmartphone,
    title: 'Feito para o navegador',
    description: 'Funciona no computador e no celular, sem instalar aplicativo.',
  },
]
</script>

<template>
  <section id="recursos" class="border-border/60 border-t">
    <div class="mx-auto max-w-6xl px-4 py-16 sm:px-6">
      <h2 class="mb-2">Tudo o que a conversa precisa</h2>
      <p class="text-muted-foreground mb-8 max-w-lg">
        Os recursos essenciais para reunir a sua comunidade, sem aba extra e sem instalação.
      </p>
      <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div v-for="feature in features" :key="feature.title" class="border-border bg-card rounded-xl border p-5">
          <div class="bg-brand-soft text-brand-text mb-3 flex h-9 w-9 items-center justify-center rounded-lg">
            <component :is="feature.icon" class="h-4 w-4" />
          </div>
          <h5 class="mb-1">{{ feature.title }}</h5>
          <p class="text-muted-foreground text-sm">{{ feature.description }}</p>
        </div>
      </div>
    </div>
  </section>
</template>
