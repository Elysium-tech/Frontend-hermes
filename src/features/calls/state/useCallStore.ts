import { computed, ref, shallowRef, watch } from 'vue'
import { defineStore } from 'pinia'
import { useAuthStore } from '@/features/auth/state/useAuthStore'
import { newClientId } from '@/shared/utils/client-id'
import {
  callSocket,
  CallSignalType,
  roomForCall,
  type CallAck,
  type CallJoinPayload,
  type CallSignalPayload,
} from '@/features/calls/services/call.socket'
import type {
  CallChatEntry,
  CallChatMessage,
  CallParticipant,
  CallParticipantsUpdate,
} from '@/features/calls/types/call.types'
import {
  createPeerConnection,
  DEFAULT_ICE_SERVERS,
  fetchGuildCallParticipants,
  fetchIceServers,
  isTrackEnabled,
  requestDisplayMedia,
  requestLocalMedia,
  setTrackEnabled,
  stopStream,
} from '@/features/calls/services/call.api'
import { SpeakingDetector } from '@/features/calls/services/speaking'

export type CallPhase = 'idle' | 'connecting' | 'active' | 'ended'

interface PeerEntry {
  pc: RTCPeerConnection
  pendingIce: RTCIceCandidateInit[]
  remoteReady: boolean
  camSender: RTCRtpSender | null
  screenSender: RTCRtpSender | null
  screenAudioSender: RTCRtpSender | null
}

type CallSignalData =
  | { sharing?: boolean; screenTrackId?: string; reply?: boolean; joined?: boolean }
  | null
  | undefined

const JOIN_TIMEOUT_MS = 12_000

export const useCallStore = defineStore('call', () => {
  const phase = ref<CallPhase>('idle')
  const guildId = ref('')
  const channelId = ref('')
  const room = ref('')
  const participants = ref<string[]>([])
  const participantsByChannel = ref<Record<string, CallParticipant[]>>({})
  const remoteStreams = ref<Record<string, MediaStream>>({})
  const remoteScreenStreams = ref<Record<string, MediaStream>>({})
  const localStream = shallowRef<MediaStream | null>(null)
  const screenStream = shallowRef<MediaStream | null>(null)
  const micOn = ref(true)
  const camOn = ref(false)
  const sharing = ref(false)
  const sharingPeers = ref<string[]>([])
  const speaking = ref<Record<string, boolean>>({})
  const callChat = ref<CallChatEntry[]>([])
  const chatSending = ref(false)
  const chatError = ref('')
  const pendingChatByClientId = ref<Record<string, string>>({})
  const error = ref('')
  const mediaError = ref('')

  const selfId = computed(() => useAuthStore().user?.id ?? '')
  const isActive = computed(() => phase.value === 'active')
  const isBusy = computed(() => phase.value === 'connecting')
  const remoteParticipants = computed(() =>
    participants.value.filter((id) => id !== selfId.value),
  )
  const hasLocalCamera = computed(
    () => Boolean(localStream.value?.getVideoTracks().length) && camOn.value,
  )
  const hasLocalVideo = computed(() => {
    if (sharing.value && screenStream.value?.getVideoTracks().length) return true
    return hasLocalCamera.value
  })

  // ICE de GET /rtc/ice (STUN/TURN) com fallback STUN público.
  const iceServers = shallowRef<RTCIceServer[]>(DEFAULT_ICE_SERVERS)

  // RTCPeerConnection não pode ser reativo (Map reativo quebra o objeto nativo).
  const peers = new Map<string, PeerEntry>()
  const announcedTo = new Set<string>()
  const remoteScreenTrackIds = new Map<string, string>()
  const detector = new SpeakingDetector()
  let unsubscribers: Array<() => void> = []
  let joinTimer: ReturnType<typeof setTimeout> | null = null

  function sendSignal(to: string, type: string, data: unknown) {
    const from = selfId.value
    if (!from) return
    const payload: CallSignalPayload = { from, to, type, data }
    callSocket.signal(payload)
  }

  function setPeerSharing(userId: string, active: boolean) {
    const has = sharingPeers.value.includes(userId)
    if (active && !has) sharingPeers.value = [...sharingPeers.value, userId]
    if (!active && has) sharingPeers.value = sharingPeers.value.filter((id) => id !== userId)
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
    if (remoteScreenStreams.value[userId]) {
      const next = { ...remoteScreenStreams.value }
      delete next[userId]
      remoteScreenStreams.value = next
    }
    remoteScreenTrackIds.delete(userId)
    setPeerSharing(userId, false)
    detector.detach(userId)
    if (userId in speaking.value) {
      const next = { ...speaking.value }
      delete next[userId]
      speaking.value = next
    }
  }

  // ---- Roster de participantes (pré-entrada e durante a call) ----

  function participantsForChannel(id: string): CallParticipant[] {
    return participantsByChannel.value[id] ?? []
  }

  function participantInfo(userId: string): CallParticipant | undefined {
    return participantsForChannel(channelId.value).find((item) => item.userId === userId)
  }

  function applyParticipantsUpdate(update: CallParticipantsUpdate) {
    participantsByChannel.value = {
      ...participantsByChannel.value,
      [update.channelId]: update.participants,
    }
    const inCurrentCall =
      (phase.value === 'active' || phase.value === 'connecting') &&
      update.guildId === guildId.value &&
      update.channelId === channelId.value
    if (!inCurrentCall) return
    const roster = new Set<string>([selfId.value, ...update.participants.map((p) => p.userId)])
    for (const existing of [...participants.value, ...peers.keys()]) {
      if (existing && existing !== selfId.value && !roster.has(existing)) {
        removeParticipant(existing)
      }
    }
    participants.value = [...roster]
  }

  async function loadGuildParticipants(targetGuildId: string): Promise<void> {
    if (!targetGuildId) return
    bind()
    const channels = await fetchGuildCallParticipants(targetGuildId)
    participantsByChannel.value = { ...participantsByChannel.value, ...channels }
  }

  // ---- Chat exclusivo da chamada ----

  function upsertCallChat(raw: CallChatMessage) {
    const mapped: CallChatMessage = { ...raw }
    const pendingTempId =
      raw.clientMessageId && pendingChatByClientId.value[raw.clientMessageId]
        ? pendingChatByClientId.value[raw.clientMessageId]
        : undefined
    if (pendingTempId) {
      const index = callChat.value.findIndex((item) => item.id === pendingTempId)
      const next: CallChatEntry = { ...mapped, clientMessageId: raw.clientMessageId, pending: false }
      if (index >= 0) callChat.value.splice(index, 1, next)
      else callChat.value.push(next)
      delete pendingChatByClientId.value[raw.clientMessageId as string]
    } else if (!callChat.value.some((item) => item.id === raw.id)) {
      callChat.value.push(mapped)
    }
    chatSending.value = Object.keys(pendingChatByClientId.value).length > 0
  }

  function sendCallChat(content: string): boolean {
    const text = content.trim()
    if (!text || phase.value !== 'active') return false
    const auth = useAuthStore()
    const clientMessageId = newClientId()
    const tempId = `pending-${clientMessageId}`
    const optimistic: CallChatEntry = {
      id: tempId,
      clientMessageId,
      userId: selfId.value,
      displayName: auth.displayName || 'Você',
      username: auth.user?.username ?? '',
      color: auth.user?.nameColor ?? null,
      content: text,
      createdAt: new Date().toISOString(),
      pending: true,
    }
    callChat.value.push(optimistic)
    pendingChatByClientId.value[clientMessageId] = tempId
    chatSending.value = true
    chatError.value = ''

    const markFailed = (message: string) => {
      chatError.value = message
      const pending = pendingChatByClientId.value[clientMessageId]
      if (pending) {
        const entry = callChat.value.find((item) => item.id === pending)
        if (entry) {
          entry.pending = false
          entry.failed = true
        }
        delete pendingChatByClientId.value[clientMessageId]
      }
      chatSending.value = Object.keys(pendingChatByClientId.value).length > 0
    }

    try {
      callSocket.sendChat({ content: text, clientMessageId }, (ack) => {
        if (!ack.ok) {
          markFailed(ack.error ?? 'Falha ao enviar mensagem')
          return
        }
        if (ack.message) {
          upsertCallChat({
            ...ack.message,
            clientMessageId: ack.clientMessageId ?? ack.message.clientMessageId,
          })
        }
      })
    } catch {
      markFailed('Conexão indisponível para enviar mensagem.')
    }
    return true
  }

  // ---- Speaking (borda verde) ----

  function isSpeaking(userId: string): boolean {
    return Boolean(userId && speaking.value[userId])
  }

  function syncSpeaking() {
    if (phase.value !== 'active' || !selfId.value) {
      detector.stop()
      speaking.value = {}
      return
    }
    detector.start((map) => {
      speaking.value = map
    })
    detector.sync(selfId.value, localStream.value)
    const peerIds = remoteParticipants.value
    detector.retain([selfId.value, ...peerIds])
    for (const id of peerIds) {
      detector.sync(id, remoteStreams.value[id])
    }
  }

  watch([phase, remoteParticipants, remoteStreams, localStream], syncSpeaking)

  function isSharing(userId: string): boolean {
    if (!userId) return false
    if (userId === selfId.value) return sharing.value
    return sharingPeers.value.includes(userId)
  }

  function flushPendingIce(entry: PeerEntry) {
    const pending = entry.pendingIce.splice(0, entry.pendingIce.length)
    pending.forEach((candidate) => {
      void entry.pc.addIceCandidate(candidate).catch(() => undefined)
    })
  }

  function isScreenTrack(
    userId: string,
    pc: RTCPeerConnection,
    track: MediaStreamTrack,
    transceiver?: RTCRtpTransceiver,
  ): boolean {
    if (track.kind !== 'video') return false
    const knownId = remoteScreenTrackIds.get(userId)
    if (knownId && knownId === track.id) return true
    const videoTransceivers = pc
      .getTransceivers()
      .filter((item) => item.receiver.track?.kind === 'video')
    const target = transceiver ?? videoTransceivers.find((item) => item.receiver.track?.id === track.id)
    return Boolean(target && videoTransceivers.indexOf(target) >= 1)
  }

  function addRemoteTrack(
    userId: string,
    pc: RTCPeerConnection,
    track: MediaStreamTrack,
    transceiver?: RTCRtpTransceiver,
  ) {
    if (isScreenTrack(userId, pc, track, transceiver)) {
      const camStream = remoteStreams.value[userId]
      if (camStream?.getTracks().some((item) => item.id === track.id)) {
        camStream.removeTrack(track)
        remoteStreams.value = { ...remoteStreams.value, [userId]: camStream }
      }
      const screen = remoteScreenStreams.value[userId] ?? new MediaStream()
      if (!screen.getTracks().some((item) => item.id === track.id)) {
        screen.addTrack(track)
      }
      remoteScreenStreams.value = { ...remoteScreenStreams.value, [userId]: screen }
      return
    }

    const current = remoteStreams.value[userId] ?? new MediaStream()
    if (!current.getTracks().some((item) => item.id === track.id)) {
      current.addTrack(track)
    }
    remoteStreams.value = { ...remoteStreams.value, [userId]: current }
  }

  function syncRemoteTracks(userId: string, pc: RTCPeerConnection) {
    // Garante que tracks de receivers sem msid também entrem nos streams
    // corretos (câmera/áudio em remoteStreams, tela em remoteScreenStreams).
    pc.getReceivers().forEach((receiver) => {
      if (receiver.track) addRemoteTrack(userId, pc, receiver.track)
    })
  }

  function ensurePeer(userId: string, asAnswerer = false): PeerEntry {
    const existing = peers.get(userId)
    if (existing) return existing

    const pc = createPeerConnection(iceServers.value)
    let camSender: RTCRtpSender | null = null
    let screenSender: RTCRtpSender | null = null
    let screenAudioSender: RTCRtpSender | null = null

    if (!asAnswerer) {
      const stream = localStream.value
      const audioTrack = stream?.getAudioTracks()[0] ?? null
      const videoTrack = stream?.getVideoTracks()[0] ?? null

      if (stream && audioTrack) {
        pc.addTrack(audioTrack, stream)
      } else {
        pc.addTransceiver('audio', { direction: 'sendrecv' })
      }

      // Áudio 1: dedicado ao áudio da tela compartilhada.
      screenAudioSender = pc.addTransceiver('audio', { direction: 'sendrecv' }).sender
      const activeScreenAudio = sharing.value
        ? (screenStream.value?.getAudioTracks()[0] ?? null)
        : null
      if (activeScreenAudio) {
        void screenAudioSender.replaceTrack(activeScreenAudio).catch(() => undefined)
      }

      if (stream && videoTrack) {
        camSender = pc.addTrack(videoTrack, stream)
      } else {
        // Vídeo 0: câmera (mantém ordem determinística dos m-lines).
        camSender = pc.addTransceiver('video', { direction: 'sendrecv' }).sender
      }

      // Vídeo 1: dedicado para compartilhamento de tela simultâneo.
      screenSender = pc.addTransceiver('video', { direction: 'sendrecv' }).sender
      const activeScreenTrack = sharing.value
        ? (screenStream.value?.getVideoTracks()[0] ?? null)
        : null
      if (activeScreenTrack) {
        void screenSender.replaceTrack(activeScreenTrack).catch(() => undefined)
      }
    }

    const entry: PeerEntry = {
      pc,
      pendingIce: [],
      remoteReady: false,
      camSender,
      screenSender,
      screenAudioSender,
    }
    peers.set(userId, entry)

    pc.onicecandidate = (event) => {
      if (event.candidate) {
        sendSignal(userId, CallSignalType.ice, event.candidate.toJSON())
      }
    }

    pc.ontrack = (event) => {
      addRemoteTrack(userId, pc, event.track, event.transceiver)
    }

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'failed') removeParticipant(userId)
    }

    return entry
  }

  async function bindAnswererTransceivers(entry: PeerEntry) {
    const transceivers = entry.pc.getTransceivers()
    const audioTransceivers = transceivers.filter((t) => t.receiver.track?.kind === 'audio')
    const videoTransceivers = transceivers.filter((t) => t.receiver.track?.kind === 'video')

    const localAudio = localStream.value?.getAudioTracks()[0] ?? null
    const localCam = localStream.value?.getVideoTracks()[0] ?? null
    const activeScreenVideo = sharing.value
      ? (screenStream.value?.getVideoTracks()[0] ?? null)
      : null
    const activeScreenAudio = sharing.value
      ? (screenStream.value?.getAudioTracks()[0] ?? null)
      : null

    if (audioTransceivers[0]) {
      audioTransceivers[0].direction = 'sendrecv'
      if (localAudio) {
        await audioTransceivers[0].sender.replaceTrack(localAudio).catch(() => undefined)
      }
    }
    if (audioTransceivers[1]) {
      audioTransceivers[1].direction = 'sendrecv'
      entry.screenAudioSender = audioTransceivers[1].sender
      if (activeScreenAudio) {
        await entry.screenAudioSender.replaceTrack(activeScreenAudio).catch(() => undefined)
      }
    }
    if (videoTransceivers[0]) {
      videoTransceivers[0].direction = 'sendrecv'
      entry.camSender = videoTransceivers[0].sender
      if (localCam) {
        await entry.camSender.replaceTrack(localCam).catch(() => undefined)
      }
    }
    if (videoTransceivers[1]) {
      videoTransceivers[1].direction = 'sendrecv'
      entry.screenSender = videoTransceivers[1].sender
      if (activeScreenVideo) {
        await entry.screenSender.replaceTrack(activeScreenVideo).catch(() => undefined)
      }
    }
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
    const entry = ensurePeer(from, true)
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
      await bindAnswererTransceivers(entry)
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

  function applyRemoteShareState(userId: string, data: CallSignalData) {
    if (typeof data?.sharing !== 'boolean') return
    if (data.sharing && data.screenTrackId) {
      remoteScreenTrackIds.set(userId, data.screenTrackId)
      const entry = peers.get(userId)
      if (entry) syncRemoteTracks(userId, entry.pc)
    } else if (!data.sharing) {
      remoteScreenTrackIds.delete(userId)
      if (remoteScreenStreams.value[userId]) {
        const next = { ...remoteScreenStreams.value }
        delete next[userId]
        remoteScreenStreams.value = next
      }
    }
    setPeerSharing(userId, data.sharing)
  }

  function handleAnnounce(from: string, data: CallSignalData) {
    addParticipant(from)
    ensurePeer(from)
    applyRemoteShareState(from, data)
    // Responde uma única vez para o recém-chegado descobrir os peers existentes.
    if (!announcedTo.has(from)) {
      announcedTo.add(from)
      const screenTrackId = sharing.value
        ? screenStream.value?.getVideoTracks()[0]?.id
        : undefined
      sendSignal(from, CallSignalType.announce, {
        reply: true,
        sharing: sharing.value,
        ...(screenTrackId ? { screenTrackId } : {}),
      })
    }
    // Regra determinística anti-glare: só o maior userId inicia a oferta.
    if (selfId.value && selfId.value > from) void createOffer(from)
  }

  function handleShare(from: string, data: CallSignalData) {
    applyRemoteShareState(from, data)
  }

  function handleSignal(payload: CallSignalPayload) {
    const { from, to, type, data } = payload
    if (!from || from === selfId.value) return

    if (type !== CallSignalType.bye) addParticipant(from)

    // O backend faz broadcast para a room inteira; filtramos pelo destinatário.
    if (to && to !== '*' && to !== selfId.value) {
      if (type !== CallSignalType.bye) addParticipant(to)
      return
    }

    switch (type) {
      case CallSignalType.announce:
        handleAnnounce(from, data as CallSignalData)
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
      case CallSignalType.share:
        handleShare(from, data as CallSignalData)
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
      callSocket.onParticipants(applyParticipantsUpdate),
      callSocket.onChatMessage(upsertCallChat),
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
    remoteScreenStreams.value = {}
    remoteScreenTrackIds.clear()
  }

  function releaseMedia() {
    stopStream(localStream.value)
    stopStream(screenStream.value)
    localStream.value = null
    screenStream.value = null
    sharing.value = false
  }

  function resetTransientCallState() {
    closeAllPeers()
    announcedTo.clear()
    releaseMedia()
    detector.stop()
    sharingPeers.value = []
    speaking.value = {}
    callChat.value = []
    chatSending.value = false
    chatError.value = ''
    pendingChatByClientId.value = {}
    error.value = ''
    mediaError.value = ''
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
    detector.stop()
    speaking.value = {}
    sharingPeers.value = []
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
    callChat.value = []
    pendingChatByClientId.value = {}
    chatSending.value = false
    chatError.value = ''
    sharingPeers.value = []
    speaking.value = {}
    announcedTo.clear()
    error.value = ''
    phase.value = 'connecting'
    detector.warmUp()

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
      const roster = ack.participants ?? []
      if (roster.length) {
        participantsByChannel.value = {
          ...participantsByChannel.value,
          [targetChannelId]: roster,
        }
        participants.value = [...new Set([selfId.value, ...roster.map((p) => p.userId)])]
      }
      callChat.value = (ack.chat ?? []).map((message) => ({ ...message }))
      phase.value = 'active'
      // Anuncia presença (e estado de share) para os peers que já estão na room.
      sendSignal('*', CallSignalType.announce, { joined: true, sharing: sharing.value })
    })
  }

  function end() {
    clearJoinTimer()
    if (room.value) {
      // Avisa os peers antes de sair (o backend não faz broadcast de call:leave).
      sendSignal('*', CallSignalType.bye, {})
      callSocket.leave({ room: room.value })
    }
    resetTransientCallState()
    phase.value = 'ended'
  }

  function reset() {
    clearJoinTimer()
    closeAllPeers()
    announcedTo.clear()
    releaseMedia()
    detector.stop()
    phase.value = 'idle'
    guildId.value = ''
    channelId.value = ''
    room.value = ''
    participants.value = []
    micOn.value = true
    camOn.value = false
    sharingPeers.value = []
    speaking.value = {}
    callChat.value = []
    chatSending.value = false
    chatError.value = ''
    pendingChatByClientId.value = {}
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

  async function replaceOutgoingScreen(
    videoTrack: MediaStreamTrack | null,
    audioTrack: MediaStreamTrack | null,
  ) {
    for (const [userId, entry] of peers.entries()) {
      let sender = entry.screenSender
      if (!sender && videoTrack) {
        const stream = screenStream.value
        const transceiver = entry.pc.addTransceiver(videoTrack, {
          direction: 'sendonly',
          ...(stream ? { streams: [stream] } : {}),
        })
        sender = transceiver.sender
        entry.screenSender = sender
        await createOffer(userId)
      } else if (sender) {
        await sender.replaceTrack(videoTrack).catch(() => undefined)
      }

      if (entry.screenAudioSender) {
        await entry.screenAudioSender.replaceTrack(audioTrack).catch(() => undefined)
      }
    }
  }

  async function startScreenShare() {
    if (sharing.value) return
    mediaError.value = ''
    try {
      screenStream.value = await requestDisplayMedia()
    } catch (err) {
      if (err instanceof Error && err.name === 'MediaPermissionError') {
        // Cancelar o seletor de tela no navegador dispara NotAllowedError; não exibir como erro de microfone/câmera.
        if ((err as { code?: string }).code !== 'denied') {
          mediaError.value = err.message
        }
      } else {
        mediaError.value =
          err instanceof Error ? err.message : 'Não foi possível compartilhar a tela.'
      }
      return
    }
    const videoTrack = screenStream.value.getVideoTracks()[0]
    if (!videoTrack) {
      stopStream(screenStream.value)
      screenStream.value = null
      return
    }
    const audioTrack = screenStream.value.getAudioTracks()[0] ?? null
    sharing.value = true
    videoTrack.addEventListener('ended', () => {
      void stopScreenShare()
    })
    await replaceOutgoingScreen(videoTrack, audioTrack)
    sendSignal('*', CallSignalType.share, { sharing: true, screenTrackId: videoTrack.id })
  }

  async function stopScreenShare() {
    if (!sharing.value) return
    stopStream(screenStream.value)
    screenStream.value = null
    sharing.value = false
    sendSignal('*', CallSignalType.share, { sharing: false })
    await replaceOutgoingScreen(null, null)
  }

  return {
    phase,
    guildId,
    channelId,
    room,
    participants,
    participantsByChannel,
    remoteStreams,
    remoteScreenStreams,
    localStream,
    screenStream,
    micOn,
    camOn,
    sharing,
    sharingPeers,
    speaking,
    callChat,
    chatSending,
    chatError,
    error,
    mediaError,
    selfId,
    isActive,
    isBusy,
    remoteParticipants,
    hasLocalCamera,
    hasLocalVideo,
    participantsForChannel,
    participantInfo,
    loadGuildParticipants,
    sendCallChat,
    isSpeaking,
    isSharing,
    start,
    end,
    reset,
    toggleMic,
    toggleCam,
    startScreenShare,
    stopScreenShare,
  }
})
