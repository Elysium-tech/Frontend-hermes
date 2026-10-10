<script setup lang="ts">
import type { Message } from '@/features/chat/types/message.schema'
import Avatar from '@/shared/components/ui/Avatar.vue'
import Badge from '@/shared/components/ui/Badge.vue'

defineProps<{ message: Message & { pending?: boolean } }>()
</script>

<template>
  <div class="hover:bg-muted/50 group px-4 py-1" :class="message.pending && 'opacity-60'">
    <div v-if="message.dateLabel" class="my-3 flex items-center gap-3">
      <div class="bg-border h-px flex-1" />
      <span class="text-muted-foreground text-[11px] font-semibold">{{ message.dateLabel }}</span>
      <div class="bg-border h-px flex-1" />
    </div>

    <div v-if="message.image" class="mb-1 max-w-2xl overflow-hidden rounded-lg border border-border">
      <img :src="message.image" alt="mídia" class="max-h-80 w-full object-cover" />
      <div class="mt-1 flex items-center gap-2">
        <span v-for="r in message.reactions" :key="r.emoji" class="bg-muted flex items-center gap-1 rounded-md px-2 py-0.5 text-sm">
          {{ r.emoji }} <span v-if="r.count" class="text-muted-foreground text-xs">{{ r.count }}</span>
        </span>
      </div>
    </div>

    <div v-if="message.content.length" class="flex gap-3">
      <Avatar :fallback="message.fallback" class="h-10 w-10" />
      <div class="min-w-0 flex-1">
        <p class="flex flex-wrap items-center gap-x-2">
          <span class="text-foreground text-[15px] font-semibold">{{ message.author }}</span>
          <Badge v-if="message.isDev" variant="outline">DEV</Badge>
          <Badge v-for="b in message.badges" :key="b" variant="secondary">{{ b }}</Badge>
          <span class="text-muted-foreground text-[11px]">{{ message.timestamp }}</span>
          <span v-if="message.pending" class="text-muted-foreground text-[11px] italic">enviando…</span>
        </p>
        <p v-for="(line, i) in message.content" :key="i" class="text-foreground/90 text-[15px] leading-snug">{{ line }}</p>
      </div>
      <span v-if="message.isNew" class="ml-auto flex items-center gap-2 self-start">
        <span class="bg-border h-px w-24 sm:w-40" />
        <span class="bg-primary text-primary-foreground rounded px-1.5 py-0.5 text-[10px] font-bold">NOVO</span>
      </span>
    </div>
  </div>
</template>
