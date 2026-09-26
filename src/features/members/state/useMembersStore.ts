import { ref } from 'vue'
import { defineStore } from 'pinia'
import { memberService } from '@/features/members/services/members.mock'
import type { MemberGroup } from '@/features/members/types/member.schema'

export const useMembersStore = defineStore('members', () => {
  const groups = ref<MemberGroup[]>([])

  async function load(serverId = 'arcadium') {
    groups.value = await memberService.listMembers(serverId)
  }

  return { groups, load }
})
