import { computed, ref, shallowRef } from 'vue'
import { defineStore } from 'pinia'
import { useAuthStore } from '@/features/auth/state/useAuthStore'
import {
  callSocket,
  CallSignalType,
  roomForCall,
  type CallAck,
  type CallJoinPayload,
  type CallSignalPayload,
} from '@/features/calls/services/call.socket'
import {
  createPeerConnection,
  DEFAULT_ICE_SERVERS,
  fetchIceServers,
  isTrackEnabled,
  requestDisplayMedia,
  requestLocalMedia,
  setTrackEnabled,
  stopStream,
} from '@/features/calls/services/call.api'

export type CallPhase = 'idle' | 'connecting' | 'active' | 'ended'

interface PeerEntry {
  pc: RTCPeerConnection
  pendingIce: RTCIceCandidateInit[]
  remoteReady: boolean
}

const JOIN_TIMEOUT_MS = 12_000

export const useCallStore = defineStore('call', () => {
  const phase = ref<CallPhase>('idle')
  const guildId = ref('')
  const channelId = ref('')
  const room = ref('')
  const participants = ref<string[]>([])
  const remoteStreams = ref<Record<string, MediaStream>>({})
  const localStream = shallowRef<MediaStream | null>(null)
  const screenStream = shallowRef<MediaStream | null>(null)
  const micOn = ref(true)
  const camOn = ref(false)
  const sharing = ref(false)
  const error = ref('')
  const mediaError = ref('')

  const selfId = computed(() => useAuthStore().user?.id ?? '')
  const isActive = computed(() => phase.value === 'active')
  const isBusy = computed(() => phase.value === 'connecting')
  const remoteParticipants = computed(() =>
    participants.value.filter((id) => id !== selfId.value),
  )
  const hasLocalVideo = computed(() => {
    if (sharing.value && screenStream.value?.getVideoTracks().length) return true
    return Boolean(localStream.value?.getVideoTracks().length) && camOn.value
  })

  // ICE de GET /rtc/ice (STUN/TURN) com fallback STUN público.
  const iceServers = shallowRef<RTCIceServer[]>(DEFAULT_ICE_SERVERS)

  // RTCPeerConnection não pode ser reativo (Map reativo quebra o objeto nativo).
  const peers = new Map<string, PeerEntry>()
  const announcedTo = new Set<string>()
  let unsubscribers: Array<() => void> = []
  let joinTimer: ReturnType<typeof setTimeout> | null = null

  function sendSignal(to: string, type: string, data: unknown) {
    const from = selfId.value
    if (!from) return
    const payload: CallSignalPayload = { from, to, type, data }
    callSocket.signal(payload)
  }

  function addParticipant(userId: string) {
    if (!userId || userId === selfId.value) return
    if (!participants.value.includes(userId)) {
      participants.value = [...participants.value, userId]
    }
  }

  function removeParticipant(userId: string) {
    participants.value = participants.value.filter((id) => id !== userId && id !== '')
    const entry = peers.get(userId)
    if (entry) {
      entry.pc.onicecandidate = null
      entry.pc.ontrack = null
      entry.pc.onconnectionstatechange = null
      entry.pc.close()
      peers.delete(userId)
    }
    if (remoteStreams.value[userId]) {
      const next = { ...remoteStreams.value }
      delete next[userId]
      remoteStreams.value = next
    }
  }

  function flushPendingIce(entry: PeerEntry) {
    const pending = entry.pendingIce.splice(0, entry.pendingIce.length)
    pending.forEach((candidate) => {
      void entry.pc.addIceCandidate(candidate).catch(() => undefined)
    })
  }

  function syncRemoteTracks(userId: string, pc: RTCPeerConnection) {
    // Garante que tracks de receivers sem msid (vídeo pré-negociado para
    // screen share) também entrem no stream exibido no tile remoto.
    const current = remoteStreams.value[userId] ?? new MediaStream()
    pc.getReceivers().forEach((receiver) => {
      const track = receiver.track
      if (track && !current.getTracks().some((item) => item.id === track.id)) {
        current.addTrack(track)
      }
    })
    if (current.getTracks().length) {
      remoteStreams.value = { ...remoteStreams.value, [userId]: current }
    }
  }

  function ensurePeer(userId: string): PeerEntry {
    const existing = peers.get(userId)
    if (existing) return existing

    const pc = createPeerConnection(iceServers.value)
    const entry: PeerEntry = { pc, pendingIce: [], remoteReady: false }
    peers.set(userId, entry)

    const stream = localStream.value
    const videoTrack = stream?.getVideoTracks()[0] ?? null
    if (stream) {
      stream.getAudioTracks().forEach((track) => pc.addTrack(track, stream))
      if (videoTrack) pc.addTrack(videoTrack, stream)
    }
    if (!videoTrack) {
      // Modo áudio-only: pré-negocia um m-line de vídeo com sender vazio para
      // o screen share usar replaceTrack sem renegociar a conexão.
      pc.addTransceiver('video', { direction: 'sendrecv' })
    }

    pc.onicecandidate = (event) => {
      if (event.candidate) {
        sendSignal(userId, CallSignalType.ice, event.candidate.toJSON())
      }
    }

    pc.ontrack = (event) => {
      // Acumula tracks por peer: addTransceiver sem msid chega sem event.streams.
      const current = remoteStreams.value[userId] ?? new MediaStream()
      if (!current.getTracks().some((track) => track.id === event.track.id)) {
        current.addTrack(event.track)
      }
      remoteStreams.value = { ...remoteStreams.value, [userId]: current }
    }

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'failed') removeParticipant(userId)
    }

    return entry
  }

  async function createOffer(userId: string) {
    const entry = ensurePeer(userId)
    if (entry.pc.signalingState !== 'stable') return
    try {
      const offer = await entry.pc.createOffer()
      await entry.pc.setLocalDescription(offer)
      sendSignal(userId, CallSignalType.offer, entry.pc.localDescription?.toJSON())
    } catch {
      error.value = 'Falha ao negociar a conexão com outro participante.'
    }
  }

  async function handleOffer(from: string, data: unknown) {
    const description = data as RTCSessionDescriptionInit | null
    if (!description?.sdp) return
    const entry = ensurePeer(from)
    const pc = entry.pc
    try {
      if (pc.signalingState === 'have-local-offer') {
        // Glare: o peer "polite" (menor id) cede e responde a oferta recebida.
        if (!selfId.value || selfId.value > from) return
        await pc.setLocalDescription({ type: 'rollback' })
      } else if (pc.signalingState !== 'stable') {
        return
      }
      await pc.setRemoteDescription(description)
      entry.remoteReady = true
      flushPendingIce(entry)
      syncRemoteTracks(from, pc)
      const answer = await pc.createAnswer()
      await pc.setLocalDescription(answer)
      sendSignal(from, CallSignalType.answer, pc.localDescription?.toJSON())
    } catch {
      error.value = 'Falha ao responder a conexão de outro participante.'
    }
  }

  async function handleAnswer(from: string, data: unknown) {
    const description = data as RTCSessionDescriptionInit | null
    if (!description?.sdp) return
    const entry = peers.get(from)
    if (!entry || entry.pc.signalingState !== 'have-local-offer') return
    try {
      await entry.pc.setRemoteDescription(description)
      entry.remoteReady = true
      flushPendingIce(entry)
      syncRemoteTracks(from, entry.pc)
    } catch {
      error.value = 'Falha ao concluir a conexão com outro participante.'
    }
  }

  async function handleIce(from: string, data: unknown) {
    const candidate = data as RTCIceCandidateInit | null
    if (!candidate?.candidate) return
    const entry = ensurePeer(from)
    if (!entry.remoteReady) {
      entry.pendingIce.push(candidate)
      return
    }
    try {
      await entry.pc.addIceCandidate(candidate)
    } catch {
      // Candidato atrasado/duplicado: ignora sem derrubar a chamada.
    }
  }

  function handleAnnounce(from: string) {
    addParticipant(from)
    ensurePeer(from)
    // Responde uma única vez para o recém-chegado descobrir os peers existentes.
    if (!announcedTo.has(from)) {
      announcedTo.add(from)
      sendSignal(from, CallSignalType.announce, { reply: true })
    }
    // Regra determinística anti-glare: só o maior userId inicia a oferta.
    if (selfId.value && selfId.value > from) void createOffer(from)
  }

  function handleSignal(payload: CallSignalPayload) {
    const { from, to, type, data } = payload
    if (!from || from === selfId.value) return

    addParticipant(from)

    // O backend faz broadcast para a room inteira; filtramos pelo destinatário.
    if (to && to !== '*' && to !== selfId.value) {
      addParticipant(to)
      return
    }

    switch (type) {
      case CallSignalType.announce:
        handleAnnounce(from)
        break
      case CallSignalType.offer:
        void handleOffer(from, data)
        break
      case CallSignalType.answer:
        void handleAnswer(from, data)
        break
      case CallSignalType.ice:
        void handleIce(from, data)
        break
      case CallSignalType.bye:
        removeParticipant(from)
        break
      default:
        break
    }
  }

  function bind() {
    if (unsubscribers.length > 0) return
    unsubscribers = [
      callSocket.onSignal(handleSignal),
      callSocket.onStatus((status) => {
        if (status === 'connected' && phase.value === 'connecting' && room.value) {
          // Reconexão do socket no meio do join: o ack pode ter se perdido.
          phase.value = 'active'
        }
        if (status === 'error' && (phase.value === 'active' || phase.value === 'connecting')) {
          error.value = 'Conexão da chamada instável. Tentando reconectar...'
        }
      }),
    ]
  }

  function unbind() {
    unsubscribers.forEach((off) => off())
    unsubscribers = []
    announcedTo.clear()
  }

  function clearJoinTimer() {
    if (joinTimer) {
      clearTimeout(joinTimer)
      joinTimer = null
    }
  }

  function closeAllPeers() {
    peers.forEach((entry) => {
      entry.pc.onicecandidate = null
      entry.pc.ontrack = null
      entry.pc.onconnectionstatechange = null
      entry.pc.close()
    })
    peers.clear()
    remoteStreams.value = {}
  }

  function releaseMedia() {
    stopStream(localStream.value)
    stopStream(screenStream.value)
    localStream.value = null
    screenStream.value = null
    sharing.value = false
  }

  async function prepareMedia(): Promise<boolean> {
    mediaError.value = ''
    try {
      localStream.value = await requestLocalMedia({ audio: true, video: true })
    } catch (videoErr) {
      try {
        localStream.value = await requestLocalMedia({ audio: true, video: false })
        mediaError.value =
          videoErr instanceof Error
            ? `${videoErr.message} Entrando apenas com áudio.`
            : 'Câmera indisponível — entrando apenas com áudio.'
      } catch (audioErr) {
        mediaError.value =
          audioErr instanceof Error
            ? audioErr.message
            : 'Não foi possível acessar microfone/câmera.'
        return false
      }
    }
    micOn.value = isTrackEnabled(localStream.value, 'audio')
    camOn.value = isTrackEnabled(localStream.value, 'video')
    return true
  }

  function fail(message: string) {
    clearJoinTimer()
    error.value = message
    phase.value = 'ended'
    closeAllPeers()
    releaseMedia()
  }

  async function start(targetGuildId: string, targetChannelId: string) {
    if (!targetGuildId || !targetChannelId) {
      fail('Servidor ou canal inválido para iniciar a chamada.')
      return
    }
    if (!selfId.value) {
      fail('Você precisa estar autenticado para entrar na chamada.')
      return
    }
    if (phase.value === 'active' || phase.value === 'connecting') end()

    bind()
    guildId.value = targetGuildId
    channelId.value = targetChannelId
    room.value = roomForCall(targetGuildId, targetChannelId)
    participants.value = [selfId.value]
    error.value = ''
    phase.value = 'connecting'

    const [ice, mediaReady] = await Promise.all([fetchIceServers(), prepareMedia()])
    iceServers.value = ice
    if (!mediaReady) {
      phase.value = 'idle'
      return
    }

    clearJoinTimer()
    joinTimer = setTimeout(() => {
      if (phase.value === 'connecting') {
        fail('Tempo esgotado ao entrar na chamada. Verifique sua conexão.')
      }
    }, JOIN_TIMEOUT_MS)

    const payload: CallJoinPayload = {
      guildId: targetGuildId,
      channelId: targetChannelId,
      userId: selfId.value,
    }
    callSocket.join(payload, (ack: CallAck) => {
      clearJoinTimer()
      if (phase.value !== 'connecting') return
      if (!ack.ok) {
        fail(ack.error ?? 'Não foi possível entrar na chamada.')
        return
      }
      room.value = ack.room ?? room.value
      phase.value = 'active'
      // Anuncia presença para os peers que já estão na room.
      sendSignal('*', CallSignalType.announce, { joined: true })
    })
  }

  function end() {
    clearJoinTimer()
    if (room.value) {
      // Avisa os peers antes de sair (o backend não faz broadcast de call:leave).
      sendSignal('*', CallSignalType.bye, {})
      callSocket.leave({ room: room.value })
    }
    closeAllPeers()
    announcedTo.clear()
    releaseMedia()
    phase.value = 'ended'
  }

  function reset() {
    clearJoinTimer()
    unbind()
    closeAllPeers()
    releaseMedia()
    phase.value = 'idle'
    guildId.value = ''
    channelId.value = ''
    room.value = ''
    participants.value = []
    micOn.value = true
    camOn.value = false
    error.value = ''
    mediaError.value = ''
  }

  function toggleMic() {
    if (!localStream.value?.getAudioTracks().length) return
    micOn.value = !micOn.value
    setTrackEnabled(localStream.value, 'audio', micOn.value)
  }

  function toggleCam() {
    if (!localStream.value?.getVideoTracks().length) return
    camOn.value = !camOn.value
    setTrackEnabled(localStream.value, 'video', camOn.value)
  }

  function findVideoSender(pc: RTCPeerConnection): RTCRtpSender | null {
    const transceiver = pc.getTransceivers().find(
      (item) => item.receiver.track?.kind === 'video',
    )
    if (transceiver?.sender) return transceiver.sender
    return pc.getSenders().find((item) => item.track?.kind === 'video') ?? null
  }

  async function replaceOutgoingVideo(track: MediaStreamTrack | null) {
    for (const [userId, entry] of peers.entries()) {
      let sender = findVideoSender(entry.pc)
      if (!sender) {
        if (!track) continue
        // Defensivo (conexão antiga sem m-line de vídeo): cria o sender e
        // renegocia para o peer receber a nova faixa.
        const stream = screenStream.value
        const transceiver = entry.pc.addTransceiver(track, {
          direction: 'sendonly',
          ...(stream ? { streams: [stream] } : {}),
        })
        sender = transceiver.sender
        await createOffer(userId)
        continue
      }
      try {
        await sender.replaceTrack(track)
      } catch {
        // Sender removido/negociação em andamento: ignora.
      }
    }
  }

  async function startScreenShare() {
    if (sharing.value) return
    try {
      screenStream.value = await requestDisplayMedia()
    } catch (err) {
      mediaError.value =
        err instanceof Error ? err.message : 'Não foi possível compartilhar a tela.'
      return
    }
    const track = screenStream.value.getVideoTracks()[0]
    if (!track) {
      stopStream(screenStream.value)
      screenStream.value = null
      return
    }
    sharing.value = true
    track.addEventListener('ended', () => {
      void stopScreenShare()
    })
    await replaceOutgoingVideo(track)
  }

  async function stopScreenShare() {
    if (!sharing.value) return
    stopStream(screenStream.value)
    screenStream.value = null
    sharing.value = false
    const cameraTrack = localStream.value?.getVideoTracks()[0] ?? null
    await replaceOutgoingVideo(cameraTrack)
  }

  return {
    phase,
    guildId,
    channelId,
    room,
    participants,
    remoteStreams,
    localStream,
    screenStream,
    micOn,
    camOn,
    sharing,
    error,
    mediaError,
    selfId,
    isActive,
    isBusy,
    remoteParticipants,
    hasLocalVideo,
    start,
    end,
    reset,
    toggleMic,
    toggleCam,
    startScreenShare,
    stopScreenShare,
  }
})
