<script setup lang="ts">
import ImageUploadField from '@/shared/components/ui/ImageUploadField.vue'
import { guildShort } from '@/features/servers/types/server.schema'

withDefaults(
  defineProps<{
    modelValue: string
    guildName?: string
    error?: string
    inputId?: string
  }>(),
  {
    guildName: '',
    error: '',
    inputId: 'guild-icon-upload',
  },
)

const emit = defineEmits<{
  (e: 'update:modelValue', value: string): void
}>()
</script>

<template>
  <ImageUploadField
    :model-value="modelValue"
    label="Imagem do servidor (opcional)"
    :fallback-text="guildShort(guildName || 'H')"
    hint="Envie uma imagem (PNG, JPG, GIF ou WebP até 10 MB). Sem imagem, usamos as iniciais."
    :error="error"
    :input-id="inputId"
    :preview-alt="guildName ? `Prévia do ícone de ${guildName}` : 'Prévia do ícone do servidor'"
    @update:model-value="emit('update:modelValue', $event)"
  />
</template>
