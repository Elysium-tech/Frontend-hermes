<script setup lang="ts">
import { reactive, ref, watch } from 'vue'
import Button from '@/shared/components/ui/Button.vue'
import Card from '@/shared/components/ui/Card.vue'
import FormField from '@/shared/components/ui/FormField.vue'
import Input from '@/shared/components/ui/Input.vue'
import Textarea from '@/shared/components/ui/Textarea.vue'
import StatusSelect from '@/features/profile/components/StatusSelect.vue'
import { UpdateProfileSchema, type BackendStatus } from '@/features/profile/types/profile.schema'
import type { User } from '@/features/auth/types/auth.schema'

const props = defineProps<{ user: User | null; saving: boolean; serverError: string }>()
const emit = defineEmits<{ (e: 'save', input: { displayName?: string; bio?: string | null; avatarUrl?: string | null; status?: BackendStatus }): void }>()

const form = reactive({ displayName: '', bio: '', avatarUrl: '', status: 'ONLINE' as BackendStatus })
const fieldErrors = ref<Record<string, string>>({})

watch(
  () => props.user,
  (u) => {
    form.displayName = u?.displayName ?? ''
    form.bio = u?.bio ?? ''
    form.avatarUrl = u?.avatarUrl ?? ''
    form.status = ((u?.status as BackendStatus) ?? 'ONLINE') as BackendStatus
  },
  { immediate: true },
)

function submit() {
  fieldErrors.value = {}
  const payload = {
    displayName: form.displayName.trim() || undefined,
    bio: form.bio.trim() === '' ? null : form.bio.trim(),
    avatarUrl: form.avatarUrl.trim() === '' ? null : form.avatarUrl.trim(),
    status: form.status,
  }
  const parsed = UpdateProfileSchema.safeParse(payload)
  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? '')
      if (key && !fieldErrors.value[key]) fieldErrors.value[key] = issue.message
    }
    return
  }
  emit('save', {
    ...(parsed.data.displayName ? { displayName: parsed.data.displayName } : {}),
    bio: parsed.data.bio ?? null,
    avatarUrl: parsed.data.avatarUrl ?? null,
    status: parsed.data.status,
  })
}
</script>

<template>
  <Card class="p-6">
    <form class="space-y-4" @submit.prevent="submit">
      <FormField label="Nome de exibição" :error="fieldErrors.displayName">
        <Input v-model="form.displayName" placeholder="Seu nome" />
      </FormField>
      <FormField label="Bio" :error="fieldErrors.bio" hint="Até 300 caracteres.">
        <Textarea v-model="form.bio" placeholder="Conte um pouco sobre você..." />
      </FormField>
      <FormField label="Avatar (URL)" :error="fieldErrors.avatarUrl">
        <Input v-model="form.avatarUrl" placeholder="https://..." />
      </FormField>
      <FormField label="Status" :error="fieldErrors.status">
        <StatusSelect v-model="form.status" />
      </FormField>
      <p v-if="serverError" class="text-destructive text-sm">{{ serverError }}</p>
      <Button type="submit" :disabled="saving">{{ saving ? 'Salvando...' : 'Salvar perfil' }}</Button>
    </form>
  </Card>
</template>
