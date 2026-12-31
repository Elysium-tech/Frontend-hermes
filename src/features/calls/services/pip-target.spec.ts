import { describe, expect, it } from 'vitest'
import { selectPipTarget } from '@/features/calls/services/pip-target'

describe('selectPipTarget', () => {
  it('prioriza o compartilhamento remoto em foco', () => {
    expect(
      selectPipTarget({
        selfId: 'self',
        focusedUserId: 'peer-2',
        isSelfSharing: true,
        remoteParticipants: ['peer-1', 'peer-2'],
        remoteSharers: ['peer-1'],
        speaking: { 'peer-1': true },
      }),
    ).toEqual({
      targetUserId: 'peer-2',
      isScreenShare: true,
      isSelfPresenting: false,
    })
  })

  it('seleciona o primeiro compartilhamento remoto quando nada está em foco', () => {
    expect(
      selectPipTarget({
        selfId: 'self',
        focusedUserId: null,
        isSelfSharing: true,
        remoteParticipants: ['peer-1', 'peer-2'],
        remoteSharers: ['peer-2'],
        speaking: { 'peer-1': true },
      }),
    ).toEqual({
      targetUserId: 'peer-2',
      isScreenShare: true,
      isSelfPresenting: false,
    })
  })

  it('ao compartilhar a própria tela com outros na sala, mostra quem está falando (sem espelhar)', () => {
    expect(
      selectPipTarget({
        selfId: 'self',
        focusedUserId: 'self',
        isSelfSharing: true,
        remoteParticipants: ['peer-1', 'peer-2'],
        remoteSharers: [],
        speaking: { 'peer-2': true },
      }),
    ).toEqual({
      targetUserId: 'peer-2',
      isScreenShare: false,
      isSelfPresenting: true,
    })

    expect(
      selectPipTarget({
        selfId: 'self',
        focusedUserId: null,
        isSelfSharing: true,
        remoteParticipants: ['peer-1', 'peer-2'],
        remoteSharers: [],
        speaking: {},
      }),
    ).toEqual({
      targetUserId: 'peer-1',
      isScreenShare: false,
      isSelfPresenting: true,
    })
  })

  it('ao compartilhar a própria tela sozinho, retorna selfId com isSelfPresenting=true e isScreenShare=false', () => {
    expect(
      selectPipTarget({
        selfId: 'self',
        focusedUserId: 'self',
        isSelfSharing: true,
        remoteParticipants: [],
        remoteSharers: [],
        speaking: {},
      }),
    ).toEqual({
      targetUserId: 'self',
      isScreenShare: false,
      isSelfPresenting: true,
    })
  })

  it('em chamada normal, prioriza quem está falando, depois primeiro remoto, depois selfId', () => {
    expect(
      selectPipTarget({
        selfId: 'self',
        focusedUserId: null,
        isSelfSharing: false,
        remoteParticipants: ['peer-1', 'peer-2'],
        remoteSharers: [],
        speaking: { 'peer-2': true },
      }),
    ).toEqual({
      targetUserId: 'peer-2',
      isScreenShare: false,
      isSelfPresenting: false,
    })

    expect(
      selectPipTarget({
        selfId: 'self',
        focusedUserId: null,
        isSelfSharing: false,
        remoteParticipants: ['peer-1', 'peer-2'],
        remoteSharers: [],
        speaking: {},
      }),
    ).toEqual({
      targetUserId: 'peer-1',
      isScreenShare: false,
      isSelfPresenting: false,
    })

    expect(
      selectPipTarget({
        selfId: 'self',
        focusedUserId: null,
        isSelfSharing: false,
        remoteParticipants: [],
        remoteSharers: [],
        speaking: {},
      }),
    ).toEqual({
      targetUserId: 'self',
      isScreenShare: false,
      isSelfPresenting: false,
    })
  })
})
