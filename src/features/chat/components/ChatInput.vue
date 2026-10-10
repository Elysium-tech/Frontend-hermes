<script setup lang="ts">
import { ref } from 'vue'
import { Plus, Gift, ImagePlus, Sticker, Smile, Gamepad2 } from '@lucide/vue'
import { ChatInputSchema } from '@/features/chat/types/message.schema'

const props = defineProps<{ channelName: string; disabled?: boolean; sending?: boolean }>()
const emit = defineEmits<{ (e: 'send', content: string): void; (e: 'typing'): void }>()

const draft = ref('')
const error = ref('')

function submit() {
  if (props.disabled || props.sending) return
  const parsed = ChatInputSchema.safeParse({ content: draft.value.trim() })
  if (!parsed.success) {
    error.value = parsed.error.issues[0]?.message ?? 'Inválido'
    return
  }
  error.value = ''
  emit('send', parsed.data.content)
  draft.value = ''
}
</script>

<template>
  <div class="bg-background px-4 pb-5">
    <form class="bg-muted flex items-center gap-2 rounded-lg px-3 py-2.5" @submit.prevent="submit">
      <button type="button" class="bg-muted-foreground/20 text-foreground hover:bg-muted-foreground/30 flex h-6 w-6 items-center justify-center rounded-full text-lg leading-none">
        <Plus class="h-4 w-4" />
      </button>
      <input
        v-model="draft"
        :disabled="disabled"
        :placeholder="`Conversar em #${channelName}`"
        class="text-foreground placeholder:text-muted-foreground flex-1 bg-transparent text-[14px] outline-none disabled:opacity-50"
        @input="emit('typing')"
      />
      <div class="text-muted-foreground flex items-center gap-3">
        <Gift class="hover:text-foreground h-5 w-5 cursor-pointer" />
        <ImagePlus class="hover:text-foreground h-5 w-5 cursor-pointer" />
        <Sticker class="hover:text-foreground h-5 w-5 cursor-pointer" />
        <Smile class="hover:text-foreground h-5 w-5 cursor-pointer" />
        <Gamepad2 class="hover:text-foreground h-5 w-5 cursor-pointer" />
      </div>
    </form>
    <p v-if="error" class="text-destructive mt-1 text-xs">{{ error }}</p>
  </div>
</template>
