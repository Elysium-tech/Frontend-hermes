<script setup lang="ts">
import { cn } from '@/shared/utils/cn'

defineProps<{ class?: string; title?: string }>()
</script>

<template>
  <svg
    viewBox="0 0 276 175"
    :class="cn('text-brand h-6 w-auto', $props.class)"
    :role="title ? 'img' : undefined"
    :aria-label="title"
    :aria-hidden="title ? undefined : 'true'"
    fill="currentColor"
  >
    <path
      d="M0 0H175C187 0 199 4 208 12C222 25 235 39 248 50C257 58 267 64 275 65L223 102C200 119 169 153 130 174C151 145 181 103 204 75C207 70 203 63 199 60C188 48 178 43 167 41H41C25 41 10 24 0 0Z"
    />
    <path d="M38 53L162 55C172 55 181 64 187 74L173 94H84C65 94 49 80 38 53Z" />
    <path
      d="M77 106L149 107C154 107 158 108 162 110L139 146H118C108 146 98 142 91 134C85 127 80 117 77 106Z"
    />
  </svg>
</template>
