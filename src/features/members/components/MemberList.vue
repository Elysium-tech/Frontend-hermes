<script setup lang="ts">
import type { MemberGroup } from '@/features/members/types/member.schema'
import Avatar from '@/shared/components/ui/Avatar.vue'
import Badge from '@/shared/components/ui/Badge.vue'

defineProps<{ groups: MemberGroup[] }>()
</script>

<template>
  <aside class="bg-card border-border hidden w-60 shrink-0 overflow-y-auto border-l px-3 py-4 lg:block scrollbar-thin">
    <div class="mb-4">
      <p class="text-foreground mb-3 px-2 text-[13px] font-semibold">Buscar Arcadium</p>
      <div v-for="g in groups" :key="g.id" class="mb-4">
        <p class="text-muted-foreground mb-2 px-2 text-[11px] font-bold">{{ g.label }}</p>
        <div
          v-for="m in g.members"
          :key="m.id"
          class="hover:bg-accent flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5"
          :class="!m.online && 'opacity-50'"
        >
          <Avatar :fallback="m.fallback" class="h-8 w-8 text-xs" :status="m.online ? 'online' : 'offline'" />
          <div class="min-w-0 leading-tight">
            <p class="text-foreground flex items-center gap-1 truncate text-[14px] font-semibold">
              {{ m.name }}
              <Badge v-if="m.bot" variant="secondary">APP</Badge>
              <Badge v-if="m.isDev" variant="outline">DEV</Badge>
            </p>
            <p v-if="m.status" class="text-muted-foreground truncate text-[11px]">{{ m.status }}</p>
          </div>
        </div>
      </div>
    </div>
  </aside>
</template>
