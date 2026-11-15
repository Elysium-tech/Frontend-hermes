<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { cn } from '@/shared/utils/cn'

const props = withDefaults(
  defineProps<{
    modelValue?: string
    length?: number
    disabled?: boolean
    invalid?: boolean
    label?: string
    class?: string
  }>(),
  { length: 6, label: 'Código de verificação' },
)

const emit = defineEmits<{ (e: 'update:modelValue', value: string): void }>()

const digits = ref<string[]>([])
const inputs = ref<HTMLInputElement[]>([])
const activeIndex = ref(0)

const size = computed(() => props.length)
const code = computed(() => digits.value.join(''))
const filled = computed(() => digits.value.filter(Boolean).length)

watch(
  () => props.modelValue,
  (value) => {
    const normalized = (value ?? '').replace(/\D/g, '').slice(0, size.value)
    const next = Array.from({ length: size.value }, (_, i) => normalized[i] ?? '')
    if (next.join('') !== digits.value.join('')) digits.value = next
  },
  { immediate: true },
)

watch(size, (value) => {
  digits.value = Array.from({ length: value }, (_, i) => digits.value[i] ?? '')
})

onMounted(() => {
  focusAt(findFirstEmpty())
})

function setInputRef(element: Element | null, index: number) {
  if (element instanceof HTMLInputElement) inputs.value[index] = element
}

function findFirstEmpty(): number {
  const index = digits.value.findIndex((digit) => !digit)
  return index === -1 ? size.value - 1 : index
}

function focusAt(index: number) {
  const target = Math.max(0, Math.min(index, size.value - 1))
  activeIndex.value = target
  nextTick(() => {
    inputs.value[target]?.focus()
    inputs.value[target]?.select()
  })
}

function commit() {
  emit('update:modelValue', code.value)
}

function setDigit(index: number, value: string) {
  digits.value[index] = value
  commit()
}

function distributeFrom(start: number, raw: string) {
  const chars = raw.replace(/\D/g, '').split('')
  if (chars.length === 0) return

  let cursor = start
  for (const char of chars) {
    if (cursor >= size.value) break
    digits.value[cursor] = char
    cursor += 1
  }

  commit()
  focusAt(cursor)
}

function onInput(index: number, event: Event) {
  const target = event.target as HTMLInputElement
  const raw = target.value.replace(/\D/g, '')

  if (!raw) {
    setDigit(index, '')
    return
  }

  // Autofill/colagem que cai em um único campo: distribui pelas caixas.
  if (raw.length > 1) {
    distributeFrom(index, raw)
    return
  }

  setDigit(index, raw)
  if (index < size.value - 1) focusAt(index + 1)
}

function onPaste(index: number, event: ClipboardEvent) {
  const text = event.clipboardData?.getData('text') ?? ''
  const onlyDigits = text.replace(/\D/g, '')
  if (!onlyDigits) return

  event.preventDefault()
  // Colar 6 dígitos no meio do campo preenche a partir do começo.
  distributeFrom(onlyDigits.length >= size.value ? 0 : index, onlyDigits)
}

function onKeydown(index: number, event: KeyboardEvent) {
  if (event.key === 'Backspace') {
    event.preventDefault()

    if (digits.value[index]) {
      setDigit(index, '')
      return
    }

    const previous = index - 1
    if (previous >= 0) {
      setDigit(previous, '')
      focusAt(previous)
    }
    return
  }

  if (event.key === 'Delete') {
    event.preventDefault()
    setDigit(index, '')
    return
  }

  if (event.key === 'ArrowLeft') {
    event.preventDefault()
    focusAt(index - 1)
    return
  }

  if (event.key === 'ArrowRight') {
    event.preventDefault()
    focusAt(index + 1)
  }
}

function onFocus(index: number) {
  activeIndex.value = index
}
</script>

<template>
  <div>
    <div :class="cn('flex items-center gap-2', $props.class)" role="group" :aria-label="label">
      <input
        v-for="index in size"
        :key="index"
        :ref="(element) => setInputRef(element as Element | null, index - 1)"
        :value="digits[index - 1] ?? ''"
        type="text"
        inputmode="numeric"
        pattern="[0-9]*"
        maxlength="1"
        :disabled="disabled"
        :aria-label="`Dígito ${index} de ${size}`"
        :aria-invalid="invalid || undefined"
        :autocomplete="index === 1 ? 'one-time-code' : 'off'"
        :class="
          cn(
            'border-input bg-background text-foreground focus-brand h-12 w-full min-w-0 rounded-lg border text-center text-xl font-semibold transition-colors',
            'font-mono tracking-[0.15em] disabled:cursor-not-allowed disabled:opacity-50',
            invalid && 'border-destructive',
            activeIndex === index - 1 && 'border-brand-strong',
          )
        "
        @input="onInput(index - 1, $event)"
        @keydown="onKeydown(index - 1, $event)"
        @paste="onPaste(index - 1, $event)"
        @focus="onFocus(index - 1)"
      />
    </div>
    <p class="sr-only" aria-live="polite">
      {{ filled }} de {{ size }} dígitos preenchidos
    </p>
  </div>
</template>
