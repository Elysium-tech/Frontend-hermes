import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { membersApi } from '@/features/members/services/members.api'
import {
  groupMembers,
  mapBackendMemberList,
  presenceFromStatus,
  roleLabel,
  type Member,
} from '@/features/members/types/member.schema'
import { onChatPresence } from '@/features/chat/services/chat.socket'
import { useAuthStore } from '@/features/auth/state/useAuthStore'

export const useMembersStore = defineStore('members', () => {
  const members = ref<Member[]>([])
  const groups = computed(() => groupMembers(members.value))
  const loading = ref(false)
  const error = ref('')
  const activeChannelId = ref('')
  let presenceBound = false

  function bindPresence() {
    if (presenceBound) return
    presenceBound = true
    onChatPresence((update) => {
      const member = members.value.find((item) => item.id === update.userId)
      if (!member) return
      member.presence = presenceFromStatus(update.status)
    })
  }

  async function load(channelId: string) {
    if (!channelId) {
      members.value = []
      activeChannelId.value = ''
      return
    }
    activeChannelId.value = channelId
    loading.value = true
    error.value = ''
    bindPresence()
    const res = await membersApi.listByChannel(channelId)
    loading.value = false
    if (!res.success) {
      error.value = res.message
      if (res.status === 401) useAuthStore().clearSession()
      return
    }
    members.value = mapBackendMemberList(res.body.members)
  }

  /** Atualiza papel localmente (evento guild:member-updated / resposta da API). */
  function setRole(userId: string, role: string) {
    const member = members.value.find((item) => item.id === userId)
    if (!member) return
    member.role = role.toUpperCase()
    member.roleLabel = roleLabel(member.role)
  }

  function removeMember(userId: string) {
    members.value = members.value.filter((item) => item.id !== userId)
  }

  return { members, groups, loading, error, activeChannelId, load, setRole, removeMember }
})
