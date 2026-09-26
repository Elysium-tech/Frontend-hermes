<script setup lang="ts">
import type { Message } from '@/features/chat/types/message.schema'
import MessageItem from './MessageItem.vue'

defineProps<{ messages: Message[]; loading: boolean }>()
</script>

<template>
  <div class="flex-1 overflow-y-auto py-4 scrollbar-thin">
    <div v-if="loading" class="space-y-3 px-4">
      <div v-for="i in 4" :key="i" class="flex animate-pulse gap-3">
        <div class="bg-muted h-10 w-10 rounded-full" />
        <div class="flex-1 space-y-2">
          <div class="bg-muted h-3 w-40 rounded" />
          <div class="bg-muted h-3 w-3/4 rounded" />
        </div>
      </div>
    </div>
    <MessageItem v-for="m in messages" v-else :key="m.id" :message="m" />
  </div>
</template>
