<script setup lang="ts">
const features = [
  { icon: '🗂️', title: 'Servidores infinitos', desc: 'Organize regras, avisos, níveis e cargos por canal. Tudo mockável via Zod.' },
  { icon: '🤖', title: 'Bots de verdade', desc: 'Apollo, Carl-bot, Loritta, Xenon — com badge APP e status ao vivo.' },
  { icon: '🎙️', title: 'Voz + mídia', desc: 'Canais de voz, preview de imagens e reações com um clique.' },
  { icon: '🛡️', title: 'Moderação DEV', desc: 'Cargos DEV, divisores de data e pill NOVO como no Discord.' },
  { icon: '⚡', title: 'Stack moderna', desc: 'Vue 3 + Tailwind v4 + shadcn-vue + Pinia + Axios + Zod + VueUse.' },
  { icon: '🌗', title: 'Light + dark', desc: 'Design system neutro com DM Sans e toggle de tema persistido.' },
]
</script>

<template>
  <section id="recursos" class="mx-auto max-w-6xl px-6 py-16">
    <h2 class="mb-2">Tudo que um clone do Discord precisa</h2>
    <p class="text-muted-foreground mb-8">Mock-first: troque os services por API real sem mexer na UI.</p>
    <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      <div v-for="f in features" :key="f.title" class="border-border bg-card rounded-xl border p-5">
        <div class="mb-2 text-2xl">{{ f.icon }}</div>
        <h5 class="mb-1">{{ f.title }}</h5>
        <p class="text-muted-foreground text-sm">{{ f.desc }}</p>
      </div>
    </div>
  </section>
</template>
