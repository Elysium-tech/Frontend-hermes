import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'

const mockSignal = vi.fn()
const mockJoin = vi.fn()
const mockLeave = vi.fn()
const signalCallbacks: Array<(payload: { from: string; to: string; type: string; data: unknown }) => void> = []

vi.mock('@/features/auth/state/useAuthStore', () => ({
  useAuthStore: () => ({
    user: { id: 'user-self', username: 'jonas', nameColor: null },
    displayName: 'Jonas',
  }),
}))

vi.mock('@/features/calls/services/call.socket', () => ({
  CallSignalType: {
    announce: 'announce',
    offer: 'offer',
    answer: 'answer',
    ice: 'ice',
    bye: 'bye',
    share: 'share',
  },
  roomForCall: (g: string, c: string) => `call:${g}:${c}`,
  callSocket: {
    join: mockJoin,
    leave: mockLeave,
    signal: mockSignal,
    sendChat: vi.fn(),
    onSignal: (cb: (payload: { from: string; to: string; type: string; data: unknown }) => void) => {
      signalCallbacks.push(cb)
      return () => undefined
    },
    onParticipants: () => () => undefined,
    onChatMessage: () => () => undefined,
    onStatus: () => () => undefined,
  },
}))

const mockRequestDisplayMedia = vi.fn()
const mockRequestLocalMedia = vi.fn()

function makeFakeTrack(kind: 'audio' | 'video', id: string) {
  return {
    kind,
    id,
    enabled: true,
    readyState: 'live',
    stop: vi.fn(),
    addEventListener: vi.fn(),
  } as unknown as MediaStreamTrack
}

function makeFakeStream(tracks: MediaStreamTrack[]) {
  const list = [...tracks]
  return {
    getTracks: () => list,
    getAudioTracks: () => list.filter((t) => t.kind === 'audio'),
    getVideoTracks: () => list.filter((t) => t.kind === 'video'),
    addTrack: (t: MediaStreamTrack) => {
      list.push(t)
    },
    removeTrack: (t: MediaStreamTrack) => {
      const idx = list.indexOf(t)
      if (idx >= 0) list.splice(idx, 1)
    },
  } as unknown as MediaStream
}

const mockFetchGuildCallParticipants = vi.fn().mockResolvedValue({})

const createdPcs: Array<{
  camSender: { replaceTrack: ReturnType<typeof vi.fn> }
  screenSender: { replaceTrack: ReturnType<typeof vi.fn> }
  screenAudioSender: { replaceTrack: ReturnType<typeof vi.fn> }
  restartIce: ReturnType<typeof vi.fn>
  pc: {
    connectionState: string
    iceConnectionState: string
    onconnectionstatechange: (() => void) | null
    oniceconnectionstatechange: (() => void) | null
    createOffer: ReturnType<typeof vi.fn>
    close: ReturnType<typeof vi.fn>
  }
  ontrack: ((e: { track: MediaStreamTrack; transceiver?: unknown }) => void) | null
}> = []

vi.mock('@/features/calls/services/call.api', () => ({
  DEFAULT_ICE_SERVERS: [],
  fetchIceServers: vi.fn().mockResolvedValue([]),
  fetchGuildCallParticipants: mockFetchGuildCallParticipants,
  requestLocalMedia: mockRequestLocalMedia,
  requestDisplayMedia: mockRequestDisplayMedia,
  stopStream: (s: MediaStream | null | undefined) => s?.getTracks().forEach((t) => t.stop()),
  setTrackEnabled: vi.fn(),
  isTrackEnabled: () => true,
  createPeerConnection: () => {
    const camSender = { replaceTrack: vi.fn().mockResolvedValue(undefined) }
    const screenSender = { replaceTrack: vi.fn().mockResolvedValue(undefined) }
    const screenAudioSender = { replaceTrack: vi.fn().mockResolvedValue(undefined) }
    const micTransceiver = {
      direction: 'sendrecv',
      sender: { replaceTrack: vi.fn().mockResolvedValue(undefined) },
      receiver: { track: makeFakeTrack('audio', 'rx-mic') },
    }
    const screenAudioTransceiver = {
      direction: 'sendrecv',
      sender: screenAudioSender,
      receiver: { track: makeFakeTrack('audio', 'rx-screen-audio') },
    }
    const camTransceiver = {
      direction: 'sendrecv',
      sender: camSender,
      receiver: { track: makeFakeTrack('video', 'rx-cam') },
    }
    const screenTransceiver = {
      direction: 'sendrecv',
      sender: screenSender,
      receiver: { track: makeFakeTrack('video', 'rx-screen') },
    }
    const pcObj = {
      signalingState: 'stable',
      connectionState: 'connected',
      iceConnectionState: 'connected',
      localDescription: { type: 'offer', sdp: 'v=0' },
      ontrack: null as ((e: { track: MediaStreamTrack; transceiver?: unknown }) => void) | null,
      onicecandidate: null,
      onconnectionstatechange: null as (() => void) | null,
      oniceconnectionstatechange: null as (() => void) | null,
      restartIce: vi.fn(),
      addTrack: vi.fn((track: MediaStreamTrack) =>
        track.kind === 'audio' ? micTransceiver.sender : camSender,
      ),
      addTransceiver: vi.fn((kind: string) =>
        kind === 'audio' ? screenAudioTransceiver : screenTransceiver,
      ),
      getTransceivers: () => [
        micTransceiver,
        screenAudioTransceiver,
        camTransceiver,
        screenTransceiver,
      ],
      getReceivers: () => [],
      createOffer: vi.fn().mockResolvedValue({ type: 'offer', sdp: 'v=0' }),
      setLocalDescription: vi.fn().mockResolvedValue(undefined),
      close: vi.fn(),
    }
    createdPcs.push({
      camSender,
      screenSender,
      screenAudioSender,
      restartIce: pcObj.restartIce,
      pc: pcObj,
      get ontrack() {
        return pcObj.ontrack
      },
      set ontrack(fn) {
        pcObj.ontrack = fn
      },
    })
    return pcObj as unknown as RTCPeerConnection
  },
}))

vi.mock('@/features/calls/services/speaking', () => ({
  SpeakingDetector: class {
    warmUp() {}
    start() {}
    stop() {}
    sync() {}
    retain() {}
    detach() {}
  },
}))

describe('useCallStore (dual stream)', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.stubGlobal('MediaStream', function (this: unknown, tracks?: MediaStreamTrack[]) {
      return makeFakeStream(tracks ?? [])
    })
    vi.stubGlobal('AudioWorkletNode', class {})
    mockSignal.mockClear()
    mockJoin.mockReset()
    mockRequestDisplayMedia.mockReset()
    mockRequestLocalMedia.mockReset()
    signalCallbacks.length = 0
    createdPcs.length = 0
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('mantém câmera no sender 0 e envia tela no sender 1 ao compartilhar', async () => {
    const { useCallStore } = await import('@/features/calls/state/useCallStore')
    const store = useCallStore()

    const localAudio = makeFakeTrack('audio', 'local-aud')
    const localCam = makeFakeTrack('video', 'local-cam')
    mockRequestLocalMedia.mockResolvedValue(makeFakeStream([localAudio, localCam]))
    mockJoin.mockImplementation((_p, ack) => ack({ ok: true, participants: [], chat: [] }))

    await store.start('g1', 'c1')

    // Peer remoto entra na chamada.
    signalCallbacks[0]({ from: 'user-peer', to: '*', type: 'announce', data: { joined: true } })
    expect(createdPcs.length).toBe(1)

    const screenTrack = makeFakeTrack('video', 'local-screen-1')
    const screenAudioTrack = makeFakeTrack('audio', 'local-screen-audio-1')
    mockRequestDisplayMedia.mockResolvedValue(makeFakeStream([screenTrack, screenAudioTrack]))

    await store.startScreenShare()

    expect(store.sharing).toBe(true)
    expect(createdPcs[0].screenSender.replaceTrack).toHaveBeenCalledWith(screenTrack)
    expect(createdPcs[0].screenAudioSender.replaceTrack).toHaveBeenCalledWith(screenAudioTrack)
    expect(createdPcs[0].camSender.replaceTrack).not.toHaveBeenCalled()
    expect(mockSignal).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'share',
        data: expect.objectContaining({ sharing: true, screenTrackId: 'local-screen-1' }),
      }),
      expect.any(Function),
    )

    await store.stopScreenShare()
    expect(store.sharing).toBe(false)
    expect(createdPcs[0].screenSender.replaceTrack).toHaveBeenLastCalledWith(null)
    expect(createdPcs[0].camSender.replaceTrack).not.toHaveBeenCalled()
  })

  it('separa câmera remota e tela remota em streams distintos', async () => {
    const { useCallStore } = await import('@/features/calls/state/useCallStore')
    const store = useCallStore()

    mockRequestLocalMedia.mockResolvedValue(makeFakeStream([makeFakeTrack('audio', 'a1')]))
    mockJoin.mockImplementation((_p, ack) => ack({ ok: true, participants: [], chat: [] }))

    await store.start('g1', 'c1')
    signalCallbacks[0]({ from: 'user-peer', to: '*', type: 'announce', data: { joined: true } })
    signalCallbacks[0]({
      from: 'user-peer',
      to: '*',
      type: 'share',
      data: { sharing: true, screenTrackId: 'peer-screen-track' },
    })

    const peerPc = createdPcs[0]
    const camTrack = makeFakeTrack('video', 'peer-cam-track')
    const screenTrack = makeFakeTrack('video', 'peer-screen-track')

    peerPc.ontrack?.({ track: camTrack })
    peerPc.ontrack?.({ track: screenTrack })

    const camVideoIds = store.remoteStreams['user-peer']?.getVideoTracks().map((t) => t.id) ?? []
    expect(camVideoIds).toContain('peer-cam-track')
    expect(camVideoIds).not.toContain('peer-screen-track')
    const screenVideoIds =
      store.remoteScreenStreams['user-peer']?.getVideoTracks().map((t) => t.id) ?? []
    expect(screenVideoIds).toContain('peer-screen-track')
    expect(screenVideoIds).not.toContain('peer-cam-track')

    // Quando o peer para de compartilhar, limpa apenas remoteScreenStreams.
    signalCallbacks[0]({ from: 'user-peer', to: '*', type: 'share', data: { sharing: false } })
    expect(store.remoteScreenStreams['user-peer']).toBeUndefined()
    expect(store.remoteStreams['user-peer']?.getVideoTracks().map((t) => t.id)).toContain(
      'peer-cam-track',
    )
  })

  it('sincroniza startedAt pelo ack de call:join e reseta ao encerrar', async () => {
    const { useCallStore } = await import('@/features/calls/state/useCallStore')
    const store = useCallStore()

    mockRequestLocalMedia.mockResolvedValue(makeFakeStream([makeFakeTrack('audio', 'a1')]))
    mockJoin.mockImplementation((_p, ack) =>
      ack({
        ok: true,
        startedAt: '2027-01-01T12:00:00.000Z',
        participants: [],
        chat: [],
      }),
    )

    await store.start('g1', 'c1')
    expect(store.startedAt).toBe(Date.parse('2027-01-01T12:00:00.000Z'))

    store.end()
    expect(store.startedAt).toBeNull()
  })

  it('não isola participante quando RTCPeerConnection vai para failed: tenta ICE restart e reconcilia roster', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const { useCallStore } = await import('@/features/calls/state/useCallStore')
    const store = useCallStore()

    mockRequestLocalMedia.mockResolvedValue(makeFakeStream([makeFakeTrack('audio', 'a1')]))
    mockJoin.mockImplementation((_p, ack) =>
      ack({
        ok: true,
        startedAt: '2027-01-01T12:00:00.000Z',
        participants: [{ userId: 'user-peer', displayName: 'Peer', username: 'peer' }],
        chat: [],
      }),
    )

    await store.start('g1', 'c1')
    signalCallbacks[0]({ from: 'user-peer', to: '*', type: 'announce', data: { joined: true } })

    expect(store.remoteParticipants).toContain('user-peer')
    const firstPeer = createdPcs[0]

    const flushMicrotasks = async () => {
      for (let i = 0; i < 6; i += 1) await Promise.resolve()
    }

    // Tentativa 1: failed dispara ICE restart sem remover participante
    firstPeer.pc.connectionState = 'failed'
    firstPeer.pc.onconnectionstatechange?.()
    await flushMicrotasks()

    expect(store.remoteParticipants).toContain('user-peer')
    expect(store.peerConnectionStates['user-peer']).toBe('reconnecting')
    expect(firstPeer.restartIce).toHaveBeenCalledTimes(1)
    expect(warnSpy).toHaveBeenCalled()

    // Tentativas 2 e 3: recria RTCPeerConnection mantendo participante
    firstPeer.pc.onconnectionstatechange?.()
    await flushMicrotasks()
    expect(createdPcs.length).toBeGreaterThanOrEqual(2)
    expect(store.remoteParticipants).toContain('user-peer')

    const secondPeer = createdPcs[createdPcs.length - 1]
    secondPeer.pc.connectionState = 'failed'
    secondPeer.pc.onconnectionstatechange?.()
    await flushMicrotasks()
    expect(store.remoteParticipants).toContain('user-peer')

    // Tentativa 4: esgota tentativas -> reconcilia com backend e remove se saiu da room
    mockFetchGuildCallParticipants.mockResolvedValueOnce({ c1: [] })
    const thirdPeer = createdPcs[createdPcs.length - 1]
    thirdPeer.pc.connectionState = 'failed'
    thirdPeer.pc.onconnectionstatechange?.()
    await flushMicrotasks()

    expect(mockFetchGuildCallParticipants).toHaveBeenCalledWith('g1')
    expect(store.remoteParticipants).not.toContain('user-peer')
    warnSpy.mockRestore()
  })

  it('loga warning e faz retry quando call:signal retorna ack com erro', async () => {
    vi.useFakeTimers()
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const { useCallStore } = await import('@/features/calls/state/useCallStore')
    const store = useCallStore()

    mockRequestLocalMedia.mockResolvedValue(makeFakeStream([makeFakeTrack('audio', 'a1')]))
    mockJoin.mockImplementation((_p, ack) => ack({ ok: true, participants: [], chat: [] }))
    mockSignal.mockImplementationOnce((_payload, ack) => {
      ack?.({ ok: false, error: 'Falha temporária' })
    })

    await store.start('g1', 'c1')
    expect(warnSpy).toHaveBeenCalledWith(
      '[call] falha ao retransmitir sinal',
      expect.objectContaining({ type: 'announce' }),
    )

    vi.advanceTimersByTime(450)
    expect(mockSignal).toHaveBeenCalledTimes(2)

    warnSpy.mockRestore()
    vi.useRealTimers()
  })
})
