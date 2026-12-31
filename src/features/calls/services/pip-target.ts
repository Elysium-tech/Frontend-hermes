export interface PipTargetInput {
  selfId: string
  focusedUserId: string | null
  isSelfSharing: boolean
  remoteParticipants: string[]
  remoteSharers: string[]
  speaking: Record<string, boolean>
}

export interface PipTargetResult {
  targetUserId: string
  isScreenShare: boolean
  isSelfPresenting: boolean
}

export function selectPipTarget(input: PipTargetInput): PipTargetResult {
  const { selfId, focusedUserId, isSelfSharing, remoteParticipants, remoteSharers, speaking } =
    input

  if (focusedUserId && focusedUserId !== selfId) {
    return {
      targetUserId: focusedUserId,
      isScreenShare: true,
      isSelfPresenting: false,
    }
  }

  if (remoteSharers.length > 0) {
    return {
      targetUserId: remoteSharers[0],
      isScreenShare: true,
      isSelfPresenting: false,
    }
  }

  if (isSelfSharing) {
    const activeRemoteSpeaker =
      remoteParticipants.find((id) => Boolean(speaking[id])) ?? remoteParticipants[0] ?? ''
    if (activeRemoteSpeaker) {
      return {
        targetUserId: activeRemoteSpeaker,
        isScreenShare: false,
        isSelfPresenting: true,
      }
    }
    return {
      targetUserId: selfId,
      isScreenShare: false,
      isSelfPresenting: true,
    }
  }

  const activeSpeaker =
    remoteParticipants.find((id) => Boolean(speaking[id])) ?? remoteParticipants[0] ?? selfId
  return {
    targetUserId: activeSpeaker,
    isScreenShare: false,
    isSelfPresenting: false,
  }
}
