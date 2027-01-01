<script setup lang="ts">
import { ref } from 'vue'
import Button from '@/shared/components/ui/Button.vue'
import FormField from '@/shared/components/ui/FormField.vue'
import Input from '@/shared/components/ui/Input.vue'
import GuildIconField from '@/features/servers/components/GuildIconField.vue'
import { CreateGuildSchema, type CreateGuildInput } from '@/features/servers/types/server.schema'

defineProps<{ loading?: boolean; serverError?: string }>()
const emit = defineEmits<{ (e: 'submit', input: CreateGuildInput): void }>()

const form = ref({ name: '', description: '', iconUrl: '' })
const fieldErrors = ref<{ name?: string; description?: string; iconUrl?: string }>({})

function submit() {
  fieldErrors.value = {}
  const parsed = CreateGuildSchema.safeParse(form.value)
  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? '')
      if (key && !fieldErrors.value[key as 'name' | 'description' | 'iconUrl']) {
        fieldErrors.value[key as 'name' | 'description' | 'iconUrl'] = issue.message
      }
    }
    return
  }
  emit('submit', {
    name: parsed.data.name,
    description: parsed.data.description || undefined,
    iconUrl: parsed.data.iconUrl?.trim() || undefined,
  })
}
</script>

<template>
  <form class="space-y-4" @submit.prevent="submit">
    <FormField label="Nome do servidor" :error="fieldErrors.name">
      <Input
        v-model="form.name"
        placeholder="Ex: Clã do Café"
        :maxlength="50"
        autocomplete="off"
      />
    </FormField>
    <FormField
      label="Descrição"
      :error="fieldErrors.description"
      hint="Opcional. Aparece no convite e ajuda as pessoas a entenderem o grupo."
    >
      <Input
        v-model="form.description"
        placeholder="Sobre o que é este servidor?"
        :maxlength="200"
        autocomplete="off"
      />
    </FormField>
    <GuildIconField
      v-model="form.iconUrl"
      :guild-name="form.name"
      :error="fieldErrors.iconUrl"
      input-id="create-guild-icon-url"
    />
    <p v-if="serverError" class="text-destructive text-sm">{{ serverError }}</p>
    <Button type="submit" class="w-full" :loading="loading">
      {{ loading ? 'Criando...' : 'Criar servidor' }}
    </Button>
  </form>
</template>
