import { ref } from 'vue'
import { defineStore } from 'pinia'
import { membersApi } from '@/features/members/services/members.api'
import { mapBackendMembers, type MemberGroup } from '@/features/members/types/member.schema'
import { useAuthStore } from '@/features/auth/state/useAuthStore'

export const useMembersStore = defineStore('members', () => {
  const groups = ref<MemberGroup[]>([])
  const loading = ref(false)
  const error = ref('')
  const activeChannelId = ref('')

  async function load(channelId: string) {
    if (!channelId) {
      groups.value = []
      activeChannelId.value = ''
      return
    }
    activeChannelId.value = channelId
    loading.value = true
    error.value = ''
    const res = await membersApi.listByChannel(channelId)
    loading.value = false
    if (!res.success) {
      error.value = res.message
      if (res.status === 401) useAuthStore().clearSession()
      return
    }
    groups.value = mapBackendMembers(res.body.members)
  }

  return { groups, loading, error, activeChannelId, load }
})
