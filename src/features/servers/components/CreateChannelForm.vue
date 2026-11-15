<script setup lang="ts">
import { ref } from 'vue'
import { Hash, Volume2 } from '@lucide/vue'
import Button from '@/shared/components/ui/Button.vue'
import FormField from '@/shared/components/ui/FormField.vue'
import Input from '@/shared/components/ui/Input.vue'
import { CreateChannelSchema, type CreateChannelInput } from '@/features/servers/types/server.schema'
import { cn } from '@/shared/utils/cn'

defineProps<{ loading?: boolean; serverError?: string }>()
const emit = defineEmits<{ (e: 'submit', input: CreateChannelInput): void }>()

const form = ref<CreateChannelInput>({ name: '', topic: '', type: 'TEXT' })
const fieldErrors = ref<{ name?: string; topic?: string }>({})

function submit() {
  fieldErrors.value = {}
  const parsed = CreateChannelSchema.safeParse(form.value)
  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? '')
      if (key === 'name' || key === 'topic') {
        fieldErrors.value[key] = issue.message
      }
    }
    return
  }
  emit('submit', parsed.data)
}
</script>

<template>
  <form class="space-y-4" @submit.prevent="submit">
    <fieldset class="space-y-2">
      <legend class="text-foreground text-sm leading-none font-medium">Tipo de canal</legend>
      <div class="grid grid-cols-2 gap-2">
        <button
          type="button"
          :class="
            cn(
              'focus-brand border-border hover:bg-accent flex items-start gap-2 rounded-lg border p-3 text-left',
              form.type === 'TEXT' && 'border-brand bg-brand-soft',
            )
          "
          :aria-pressed="form.type === 'TEXT'"
          @click="form.type = 'TEXT'"
        >
          <Hash class="text-muted-foreground mt-0.5 h-4 w-4 shrink-0" />
          <span>
            <span class="text-foreground block text-sm font-semibold">Texto</span>
            <span class="text-muted-foreground block text-[11px]">Conversas e histórico</span>
          </span>
        </button>
        <button
          type="button"
          :class="
            cn(
              'focus-brand border-border hover:bg-accent flex items-start gap-2 rounded-lg border p-3 text-left',
              form.type === 'VOICE' && 'border-brand bg-brand-soft',
            )
          "
          :aria-pressed="form.type === 'VOICE'"
          @click="form.type = 'VOICE'"
        >
          <Volume2 class="text-muted-foreground mt-0.5 h-4 w-4 shrink-0" />
          <span>
            <span class="text-foreground block text-sm font-semibold">Voz</span>
            <span class="text-muted-foreground block text-[11px]">Chamada ao entrar</span>
          </span>
        </button>
      </div>
    </fieldset>

    <FormField label="Nome do canal" :error="fieldErrors.name">
      <Input
        v-model="form.name"
        placeholder="Ex: geral"
        :maxlength="50"
        autocomplete="off"
      />
    </FormField>

    <FormField
      label="Tópico"
      :error="fieldErrors.topic"
      hint="Opcional. Uma frase sobre o assunto do canal."
    >
      <Input
        v-model="form.topic"
        placeholder="Ex: conversas do dia a dia"
        :maxlength="200"
        autocomplete="off"
      />
    </FormField>

    <p v-if="serverError" class="text-destructive text-sm">{{ serverError }}</p>
    <Button type="submit" class="w-full" :loading="loading">
      {{ loading ? 'Criando...' : 'Criar canal' }}
    </Button>
  </form>
</template>
