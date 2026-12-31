<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useId, watch } from 'vue'
import { Check, ChevronDown } from '@lucide/vue'
import { cn } from '@/shared/utils/cn'

export interface SelectOption {
  value: string
  label: string
}

const props = withDefaults(
  defineProps<{
    modelValue?: string
    options: SelectOption[]
    ariaLabel?: string
    placeholder?: string
    disabled?: boolean
    dark?: boolean
    class?: string
    menuClass?: string
  }>(),
  { modelValue: '', disabled: false, dark: false },
)

const emit = defineEmits<{ (e: 'update:modelValue', value: string): void }>()

const baseId = useId()
const triggerEl = ref<HTMLButtonElement | null>(null)
const menuEl = ref<HTMLDivElement | null>(null)
const open = ref(false)
const activeIndex = ref(0)
const coords = ref({ left: 0, top: 0, width: 72, placement: 'bottom' as 'top' | 'bottom' })

const selectedIndex = computed(() =>
  props.options.findIndex((option) => option.value === props.modelValue),
)
const selectedOption = computed(() => props.options[selectedIndex.value] ?? null)

function optionId(index: number) {
  return `${baseId}-option-${index}`
}

function updatePosition() {
  const trigger = triggerEl.value
  const menu = menuEl.value
  if (!trigger || !menu) return
  const rect = trigger.getBoundingClientRect()
  const width = Math.max(rect.width, 72)
  const menuRect = menu.getBoundingClientRect()
  const height = menuRect.height || props.options.length * 30 + 8
  const gap = 4
  const margin = 8
  const left = Math.min(
    Math.max(margin, rect.left),
    Math.max(margin, window.innerWidth - width - margin),
  )
  let top = rect.bottom + gap
  let placement: 'top' | 'bottom' = 'bottom'
  if (top + height > window.innerHeight - margin) {
    top = Math.max(margin, rect.top - gap - height)
    placement = 'top'
  }
  coords.value = { left, top, width, placement }
}

function openMenu() {
  if (props.disabled || open.value) return
  activeIndex.value = selectedIndex.value >= 0 ? selectedIndex.value : 0
  open.value = true
  void nextTick(() => {
    updatePosition()
    window.addEventListener('scroll', onViewportChange, true)
    window.addEventListener('resize', onViewportChange)
  })
}

function closeMenu(refocus = false) {
  if (!open.value) return
  open.value = false
  window.removeEventListener('scroll', onViewportChange, true)
  window.removeEventListener('resize', onViewportChange)
  if (refocus) void nextTick(() => triggerEl.value?.focus())
}

function toggle() {
  if (open.value) closeMenu()
  else openMenu()
}

function onViewportChange() {
  if (open.value) updatePosition()
}

function select(value: string) {
  emit('update:modelValue', value)
  closeMenu(true)
}

function moveActive(delta: number) {
  if (!props.options.length) return
  activeIndex.value = (activeIndex.value + delta + props.options.length) % props.options.length
}

function onTriggerKeydown(event: KeyboardEvent) {
  if (props.disabled) return
  if (!open.value) {
    if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(event.key)) {
      event.preventDefault()
      openMenu()
    }
    return
  }
  switch (event.key) {
    case 'ArrowDown':
      event.preventDefault()
      moveActive(1)
      break
    case 'ArrowUp':
      event.preventDefault()
      moveActive(-1)
      break
    case 'Home':
      event.preventDefault()
      activeIndex.value = 0
      break
    case 'End':
      event.preventDefault()
      activeIndex.value = props.options.length - 1
      break
    case 'Enter':
    case ' ':
      event.preventDefault()
      if (props.options[activeIndex.value]) select(props.options[activeIndex.value].value)
      break
    case 'Escape':
      event.preventDefault()
      closeMenu()
      break
    case 'Tab':
      closeMenu()
      break
    default:
      break
  }
}

function onDocumentPointerDown(event: PointerEvent) {
  if (!open.value) return
  const target = event.target as Node | null
  if (
    target &&
    (triggerEl.value?.contains(target) || menuEl.value?.contains(target))
  ) {
    return
  }
  closeMenu()
}

watch(
  () => props.disabled,
  (disabled) => {
    if (disabled) closeMenu()
  },
)

watch(
  () => props.modelValue,
  () => {
    if (open.value && selectedIndex.value >= 0) activeIndex.value = selectedIndex.value
  },
)

onMounted(() => document.addEventListener('pointerdown', onDocumentPointerDown, true))

onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', onDocumentPointerDown, true)
  window.removeEventListener('scroll', onViewportChange, true)
  window.removeEventListener('resize', onViewportChange)
})
</script>

<template>
  <button
    ref="triggerEl"
    type="button"
    role="combobox"
    :disabled="disabled"
    :aria-label="ariaLabel"
    :aria-expanded="open"
    aria-haspopup="listbox"
    :aria-controls="open ? `${baseId}-listbox` : undefined"
    :aria-activedescendant="open ? optionId(activeIndex) : undefined"
    :class="
      cn(
        'focus-brand inline-flex h-7 shrink-0 items-center justify-between gap-1.5 rounded-md border px-2 text-[11px] font-semibold tabular-nums transition-colors outline-none disabled:cursor-not-allowed disabled:opacity-50',
        dark
          ? 'border-white/10 bg-neutral-900 text-neutral-200 hover:bg-white/10'
          : 'border-border bg-background text-foreground hover:bg-accent',
        props.class,
      )
    "
    @click="toggle"
    @keydown="onTriggerKeydown"
  >
    <span class="truncate">{{ selectedOption?.label ?? placeholder ?? modelValue }}</span>
    <ChevronDown
      class="h-3.5 w-3.5 shrink-0 opacity-70 transition-transform duration-150"
      :class="open && 'rotate-180'"
    />
  </button>

  <Teleport to="body">
    <Transition
      enter-active-class="transition-[opacity,transform] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)]"
      enter-from-class="opacity-0 scale-95 motion-reduce:scale-100"
      enter-to-class="opacity-100 scale-100"
      leave-active-class="transition-[opacity,transform] duration-100 ease-[cubic-bezier(0.23,1,0.32,1)]"
      leave-from-class="opacity-100 scale-100"
      leave-to-class="opacity-0 scale-95 motion-reduce:scale-100"
    >
      <div
        v-if="open"
        :id="`${baseId}-listbox`"
        ref="menuEl"
        role="listbox"
        :aria-label="ariaLabel"
        :style="{
          left: `${coords.left}px`,
          top: `${coords.top}px`,
          width: `${coords.width}px`,
          transformOrigin: coords.placement === 'top' ? 'bottom center' : 'top center',
        }"
        :class="
          cn(
            'fixed z-[110] min-w-[72px] rounded-md border p-1 shadow-lg',
            dark
              ? 'dark border-white/10 bg-neutral-900 text-neutral-100'
              : 'border-border bg-popover text-popover-foreground',
            props.menuClass,
          )
        "
      >
        <button
          v-for="(option, index) in options"
          :id="optionId(index)"
          :key="option.value"
          type="button"
          role="option"
          :aria-selected="option.value === modelValue"
          :class="
            cn(
              'focus-brand flex w-full items-center justify-between gap-2 rounded-sm px-2 py-1.5 text-left text-[11px] font-semibold transition-colors',
              index === activeIndex && (dark ? 'bg-white/10' : 'bg-accent'),
              option.value === modelValue
                ? dark
                  ? 'text-white'
                  : 'text-foreground'
                : dark
                  ? 'text-neutral-300'
                  : 'text-popover-foreground',
            )
          "
          @mouseenter="activeIndex = index"
          @click="select(option.value)"
        >
          <span>{{ option.label }}</span>
          <Check v-if="option.value === modelValue" class="h-3.5 w-3.5 shrink-0" />
        </button>
      </div>
    </Transition>
  </Teleport>
</template>
