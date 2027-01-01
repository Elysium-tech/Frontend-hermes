import { ref } from 'vue'
import { defineStore } from 'pinia'
import type { Presence } from '@/features/members/types/member.schema'

export interface ProfileAnchorRect {
  left: number
  top: number
  width: number
  height: number
}

export interface ProfileModalTarget {
  identifier: string
  name?: string
  username?: string
  avatarUrl?: string | null
  color?: string | null
  role?: string | null
  roleLabel?: string | null
  presence?: Presence | null
  anchor?: ProfileAnchorRect | null
}

export function anchorRectFromTarget(target: EventTarget | null): ProfileAnchorRect | null {
  if (!(target instanceof Element)) return null
  const rect = target.getBoundingClientRect()
  return { left: rect.left, top: rect.top, width: rect.width, height: rect.height }
}

export const useProfileModalStore = defineStore('profileModal', () => {
  const open = ref(false)
  const target = ref<ProfileModalTarget | null>(null)

  function openProfile(
    identifier: string,
    fallback: Omit<Partial<ProfileModalTarget>, 'identifier'> = {},
    anchor?: ProfileAnchorRect | null,
  ) {
    const clean = identifier.trim()
    if (!clean) return
    target.value = { identifier: clean, ...fallback, anchor: anchor ?? null }
    open.value = true
  }

  function closeProfile() {
    open.value = false
  }

  return { open, target, openProfile, closeProfile }
})
