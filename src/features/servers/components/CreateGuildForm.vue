<script setup lang="ts">
import { ref } from 'vue'
import Button from '@/shared/components/ui/Button.vue'
import Card from '@/shared/components/ui/Card.vue'
import FormField from '@/shared/components/ui/FormField.vue'
import Input from '@/shared/components/ui/Input.vue'
import { CreateGuildSchema, type CreateGuildInput } from '@/features/servers/types/server.schema'

defineProps<{ loading?: boolean; serverError?: string }>()
const emit = defineEmits<{ (e: 'submit', input: CreateGuildInput): void }>()

const form = ref({ name: '', description: '' })
const fieldErrors = ref<{ name?: string; description?: string }>({})

function submit() {
  fieldErrors.value = {}
  const parsed = CreateGuildSchema.safeParse(form.value)
  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? '')
      if (key && !fieldErrors.value[key as 'name' | 'description']) {
        fieldErrors.value[key as 'name' | 'description'] = issue.message
      }
    }
    return
  }
  emit('submit', { name: parsed.data.name, description: parsed.data.description || undefined })
}
</script>

<template>
  <Card class="w-full max-w-md p-6">
    <h2 class="mb-1 text-xl font-extrabold">Criar servidor</h2>
    <p class="text-muted-foreground mb-4 text-sm">Dê um nome e uma descrição curta para começar.</p>
    <form class="space-y-4" @submit.prevent="submit">
      <FormField label="Nome" :error="fieldErrors.name">
        <Input v-model="form.name" placeholder="Ex: Clã do Café" maxlength="50" />
      </FormField>
      <FormField label="Descrição (opcional)" :error="fieldErrors.description">
        <Input v-model="form.description" placeholder="Sobre o que é este servidor?" maxlength="200" />
      </FormField>
      <p v-if="serverError" class="text-destructive text-sm">{{ serverError }}</p>
      <Button type="submit" class="w-full" :disabled="loading">
        {{ loading ? 'Criando...' : 'Criar servidor' }}
      </Button>
    </form>
  </Card>
</template>
