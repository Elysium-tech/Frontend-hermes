<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { Loader2, Trash2 } from '@lucide/vue'
import Input from '@/shared/components/ui/Input.vue'
import Button from '@/shared/components/ui/Button.vue'
import { guildShort, isValidGuildIconUrl } from '@/features/servers/types/server.schema'

const props = withDefaults(
  defineProps<{
    modelValue: string
    guildName?: string
    error?: string
    inputId?: string
  }>(),
  {
    guildName: '',
    error: '',
    inputId: 'guild-icon-url',
  },
)

const emit = defineEmits<{
  (e: 'update:modelValue', value: string): void
}>()

const imageLoading = ref(false)
const imageFailed = ref(false)

const trimmedUrl = computed(() => props.modelValue.trim())
const formatValid = computed(() => isValidGuildIconUrl(trimmedUrl.value))
const canPreview = computed(() => Boolean(trimmedUrl.value) && formatValid.value && !imageFailed.value)
const fallbackInitials = computed(() => guildShort(props.guildName || 'H'))

const validationMessage = computed(() => {
  if (props.error) return props.error
  if (trimmedUrl.value && !formatValid.value) {
    return 'Informe uma URL http:// ou https:// válida.'
  }
  if (imageFailed.value) {
    return 'Não foi possível carregar a imagem dessa URL.'
  }
  return ''
})

watch(trimmedUrl, (next) => {
  imageFailed.value = false
  imageLoading.value = Boolean(next) && isValidGuildIconUrl(next)
})

function onLoad() {
  imageLoading.value = false
  imageFailed.value = false
}

function onError() {
  imageLoading.value = false
  imageFailed.value = true
}

function clear() {
  imageFailed.value = false
  imageLoading.value = false
  emit('update:modelValue', '')
}
</script>

<template>
  <div class="space-y-2">
    <label :for="inputId" class="text-foreground block text-xs font-semibold">
      URL da imagem do servidor (opcional)
    </label>
    <div class="flex items-center gap-3">
      <div
        class="bg-muted border-border relative flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full border text-sm font-bold text-muted-foreground"
      >
        <img
          v-if="canPreview"
          :src="trimmedUrl"
          :alt="guildName ? `Prévia do ícone de ${guildName}` : 'Prévia do ícone do servidor'"
          class="h-full w-full object-cover"
          @load="onLoad"
          @error="onError"
        />
        <span v-else>{{ fallbackInitials }}</span>
        <div
          v-if="imageLoading"
          class="absolute inset-0 flex items-center justify-center bg-black/45 text-white"
          aria-hidden="true"
        >
          <Loader2 class="h-4 w-4 animate-spin" />
        </div>
      </div>

      <div class="flex min-w-0 flex-1 items-center gap-2">
        <Input
          :id="inputId"
          :model-value="modelValue"
          type="url"
          placeholder="https://exemplo.com/icone.png"
          :maxlength="500"
          autocomplete="off"
          spellcheck="false"
          :aria-invalid="Boolean(validationMessage)"
          :aria-describedby="validationMessage ? `${inputId}-error` : `${inputId}-hint`"
          @update:model-value="emit('update:modelValue', $event)"
        />
        <Button
          v-if="trimmedUrl"
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label="Remover imagem do servidor"
          title="Remover imagem"
          @click="clear"
        >
          <Trash2 class="h-4 w-4" />
        </Button>
      </div>
    </div>
    <p
      v-if="validationMessage"
      :id="`${inputId}-error`"
      class="text-destructive text-xs"
      role="alert"
    >
      {{ validationMessage }}
    </p>
    <p v-else :id="`${inputId}-hint`" class="text-muted-foreground text-[11px]">
      Cole o link direto de uma imagem (PNG, JPG, WebP). Deixe vazio para usar as iniciais.
    </p>
  </div>
</template>
