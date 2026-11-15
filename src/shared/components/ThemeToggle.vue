<script setup lang="ts">
import { Moon, Sun } from '@lucide/vue'
import { useDark, useToggle } from '@vueuse/core'
import Button from '@/shared/components/ui/Button.vue'

const isDark = useDark({ initialValue: 'auto', storageKey: 'vueuse-color-scheme' })
const toggle = useToggle(isDark)
</script>

<template>
  <Button variant="ghost" size="icon" aria-label="Alternar tema" @click="toggle()">
    <Sun v-if="isDark" class="h-5 w-5" />
    <Moon v-else class="h-5 w-5" />
  </Button>
</template>
