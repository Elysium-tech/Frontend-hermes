<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import Button from '@/shared/components/ui/Button.vue'
import Card from '@/shared/components/ui/Card.vue'
import FormField from '@/shared/components/ui/FormField.vue'
import Input from '@/shared/components/ui/Input.vue'
import Textarea from '@/shared/components/ui/Textarea.vue'
import ImageUploadField from '@/shared/components/ui/ImageUploadField.vue'
import StatusSelect from '@/features/profile/components/StatusSelect.vue'
import { UpdateProfileSchema, type BackendStatus } from '@/features/profile/types/profile.schema'
import type { User } from '@/features/auth/types/auth.schema'
import { NAME_COLOR_PRESETS, isValidNameColor, userColor } from '@/shared/utils/user-color'

const props = defineProps<{ user: User | null; saving: boolean; serverError: string }>()
const emit = defineEmits<{
  (
    e: 'save',
    input: {
      displayName?: string
      bio?: string | null
      avatarUrl?: string | null
      nameColor?: string | null
      status?: BackendStatus
    },
  ): void
}>()

const form = reactive({
  displayName: '',
  bio: '',
  avatarUrl: '',
  nameColor: '',
  status: 'ONLINE' as BackendStatus,
})
const fieldErrors = ref<Record<string, string>>({})

const previewColor = computed(() =>
  userColor(
    props.user?.id || props.user?.username || form.displayName || 'auto',
    form.nameColor.trim() || null,
  ),
)
const pickerValue = computed(() => (isValidNameColor(form.nameColor) ? form.nameColor : '#3b82f6'))

watch(
  () => props.user,
  (u) => {
    form.displayName = u?.displayName ?? ''
    form.bio = u?.bio ?? ''
    form.avatarUrl = u?.avatarUrl ?? ''
    form.nameColor = u?.nameColor ?? ''
    form.status = ((u?.status as BackendStatus) ?? 'ONLINE') as BackendStatus
  },
  { immediate: true },
)

function applyPreset(color?: string) {
  form.nameColor = color ?? ''
}

function onColorPick(event: Event) {
  const target = event.target as HTMLInputElement
  form.nameColor = target.value
}

function submit() {
  fieldErrors.value = {}
  const payload = {
    displayName: form.displayName.trim() || undefined,
    bio: form.bio.trim() === '' ? null : form.bio.trim(),
    avatarUrl: form.avatarUrl.trim() === '' ? null : form.avatarUrl.trim(),
    nameColor: form.nameColor.trim() === '' ? null : form.nameColor.trim(),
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
    nameColor: parsed.data.nameColor ?? null,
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
      <ImageUploadField
        v-model="form.avatarUrl"
        label="Foto de perfil"
        :fallback-text="form.displayName.trim() || user?.displayName || user?.username || 'U'"
        hint="Envie uma foto (PNG, JPG, GIF ou WebP até 10 MB)."
        :error="fieldErrors.avatarUrl"
        input-id="profile-avatar-upload"
        preview-alt="Prévia da foto de perfil"
      />
      <FormField
        label="Cor do nome"
        :error="fieldErrors.nameColor"
        hint="Essa cor aparece no seu nome nas mensagens, membros e chamadas."
      >
        <div class="border-border bg-muted/40 space-y-3 rounded-lg border p-3">
          <div class="flex flex-wrap items-center gap-2">
            <span class="truncate text-sm font-semibold" :style="{ color: previewColor }">
              {{ form.displayName.trim() || user?.displayName || 'Seu nome' }}
            </span>
            <span class="text-muted-foreground text-[11px]">
              {{ form.nameColor ? form.nameColor.toUpperCase() : 'Cor automática' }}
            </span>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <button
              type="button"
              class="focus-brand border-border hover:bg-accent text-foreground rounded-full border px-3 py-1 text-xs font-semibold"
              :class="!form.nameColor && 'bg-accent ring-2 ring-ring'"
              @click="applyPreset('')"
            >
              Automática
            </button>
            <button
              v-for="color in NAME_COLOR_PRESETS"
              :key="color"
              type="button"
              class="focus-brand h-7 w-7 rounded-full border-2 transition-transform hover:scale-110"
              :class="
                form.nameColor.toLowerCase() === color
                  ? 'border-foreground scale-110'
                  : 'border-transparent'
              "
              :style="{ backgroundColor: color }"
              :aria-label="`Usar cor ${color}`"
              :title="color"
              @click="applyPreset(color)"
            />
            <label
              class="focus-brand border-border hover:bg-accent flex h-7 cursor-pointer items-center gap-1.5 rounded-full border px-2 text-[11px] font-semibold"
            >
              <input
                type="color"
                class="h-4 w-4 cursor-pointer border-0 bg-transparent p-0"
                :value="pickerValue"
                aria-label="Escolher cor personalizada"
                @input="onColorPick"
              />
              Personalizada
            </label>
          </div>
        </div>
      </FormField>
      <FormField
        label="Status"
        :error="fieldErrors.status"
        hint="Seu status aparece para os membros e define se os sons de notificação tocam."
      >
        <StatusSelect v-model="form.status" />
      </FormField>
      <p v-if="serverError" class="text-destructive text-sm">{{ serverError }}</p>
      <Button type="submit" :disabled="saving">{{ saving ? 'Salvando...' : 'Salvar perfil' }}</Button>
    </form>
  </Card>
</template>
