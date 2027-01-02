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
import {
  createNoiseSuppressionGraph,
  DEFAULT_NOISE_SUPPRESSION_PRESET,
  isNoiseSuppressionSupported,
  NOISE_SUPPRESSION_PRESETS,
  type NoiseSuppressionGraph,
  type NoiseSuppressionPreset,
} from '@/features/calls/services/noise-suppression'
import {
  playNotificationSound,
  playUiSound,
  unlockUiSounds,
} from '@/shared/services/sound-effects'
import type { AudioAttachment } from '@/shared/types/audio'
import type { MediaAttachmentPayload } from '@/features/chat/services/media-upload'

export type CallPhase = 'idle' | 'connecting' | 'active' | 'ended'
export type CallAudioSource = 'mic' | 'presentation'

export interface CallAudioPreference {
  micVolume: number
  micMuted: boolean
  presentationVolume: number
  presentationMuted: boolean
}

export interface RemoteAudioTracks {
  mic: MediaStreamTrack | null
  presentation: MediaStreamTrack | null
}

interface PeerEntry {
  pc: RTCPeerConnection
  pendingIce: RTCIceCandidateInit[]
  remoteReady: boolean
  micTransceiver: RTCRtpTransceiver | null
  videoTransceiver: RTCRtpTransceiver | null
  screenVideoTransceiver: RTCRtpTransceiver | null
  screenAudioTransceiver: RTCRtpTransceiver | null
  recoveryAttempts: number
  disconnectTimer: ReturnType<typeof setTimeout> | null
  recovering: boolean
}

export type PeerConnectionPhase = 'connecting' | 'connected' | 'reconnecting' | 'failed'

type CallSignalData =
  | {
      sharing?: boolean
      hasAudio?: boolean
      screenTrackId?: string
      reply?: boolean
      joined?: boolean
      iceRestart?: boolean
    }
  | null
  | undefined

const JOIN_TIMEOUT_MS = 12_000
const AUDIO_PREFS_STORAGE_KEY = 'hermes:call:audio-prefs'
const NOISE_SUPPRESSION_STORAGE_KEY = 'hermes:call:noise-suppression'
const NOISE_PRESET_STORAGE_KEY = 'hermes:call:noise-suppression-preset'

function loadNoiseSuppressionPreference(): boolean {
  if (typeof localStorage === 'undefined') return true
  try {
    return localStorage.getItem(NOISE_SUPPRESSION_STORAGE_KEY) !== '0'
  } catch {
    return true
  }
}

function loadNoiseSuppressionPreset(): NoiseSuppressionPreset {
  if (typeof localStorage === 'undefined') return DEFAULT_NOISE_SUPPRESSION_PRESET
  try {
    const stored = localStorage.getItem(NOISE_PRESET_STORAGE_KEY)
    if (stored && stored in NOISE_SUPPRESSION_PRESETS) {
      return stored as NoiseSuppressionPreset
    }
  } catch {
  }
  return DEFAULT_NOISE_SUPPRESSION_PRESET
}
const DEFAULT_AUDIO_PREFERENCE: CallAudioPreference = {
  micVolume: 1,
  micMuted: false,
  presentationVolume: 1,
  presentationMuted: false,
}

function clampVolume(value: unknown, fallback: number): number {
  const numeric = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(numeric)) return fallback
  return Math.min(1, Math.max(0, numeric))
}

function loadStoredAudioPreferences(): Record<string, CallAudioPreference> {
  if (typeof localStorage === 'undefined') return {}
  try {
    const raw = JSON.parse(localStorage.getItem(AUDIO_PREFS_STORAGE_KEY) ?? '{}') as Record<
      string,
      Partial<CallAudioPreference>
    >
    const parsed: Record<string, CallAudioPreference> = {}
    for (const [userId, pref] of Object.entries(raw ?? {})) {
      if (!userId || !pref || typeof pref !== 'object') continue
      parsed[userId] = {
        micVolume: clampVolume(pref.micVolume, 1),
        micMuted: Boolean(pref.micMuted),
        presentationVolume: clampVolume(pref.presentationVolume, 1),
        presentationMuted: Boolean(pref.presentationMuted),
      }
    }
    return parsed
  } catch {
    return {}
  }
}

export const useCallStore = defineStore('call', () => {
  const phase = ref<CallPhase>('idle')
  const startedAt = ref<number | null>(null)
  const guildId = ref('')
  const channelId = ref('')
  const room = ref('')
  const participants = ref<string[]>([])
  const participantsByChannel = ref<Record<string, CallParticipant[]>>({})
  const remoteStreams = ref<Record<string, MediaStream>>({})
  const remoteScreenStreams = ref<Record<string, MediaStream>>({})
  const remoteAudioTracks = shallowRef<Record<string, RemoteAudioTracks>>({})
  const peerConnectionStates = ref<Record<string, PeerConnectionPhase>>({})
  const audioPreferences = ref<Record<string, CallAudioPreference>>(loadStoredAudioPreferences())
  const localStream = shallowRef<MediaStream | null>(null)
  // Stream bruto do getUserMedia (mic + câmera), preservado para fallback/reenable do RNNoise.
  const rawLocalStream = shallowRef<MediaStream | null>(null)
  const screenStream = shallowRef<MediaStream | null>(null)
  const noiseSuppressionEnabled = ref(loadNoiseSuppressionPreference())
  const noiseSuppressionPreset = ref<NoiseSuppressionPreset>(loadNoiseSuppressionPreset())
  const noiseSuppressionSupported = ref(isNoiseSuppressionSupported())
  const noiseSuppressionActive = ref(false)
  const micOn = ref(true)
  const camOn = ref(false)
  const sharing = ref(false)
  const sharingPeers = ref<string[]>([])
  const presentationAudioPeers = ref<string[]>([])
  const speaking = ref<Record<string, boolean>>({})
  const callChat = ref<CallChatEntry[]>([])
  const callChatUnread = ref(0)
  const callChatOpen = ref(false)
  const callChatNotice = ref<CallChatMessage | null>(null)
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
  let noiseGraph: NoiseSuppressionGraph | null = null
  let noiseGraphRequest = 0
  let camTogglePending = false
  let lastCallConnectionStatus: string | null = null
  let rejoiningCall = false

  function setPeerConnectionState(userId: string, state: PeerConnectionPhase | null) {
    if (!userId) return
    if (state === null) {
      if (userId in peerConnectionStates.value) {
        const next = { ...peerConnectionStates.value }
        delete next[userId]
        peerConnectionStates.value = next
      }
      return
    }
    if (peerConnectionStates.value[userId] === state) return
    peerConnectionStates.value = { ...peerConnectionStates.value, [userId]: state }
  }

  function clearPeerDisconnectTimer(entry: PeerEntry) {
    if (entry.disconnectTimer) {
      clearTimeout(entry.disconnectTimer)
      entry.disconnectTimer = null
    }
  }

  function disposePeerEntry(entry: PeerEntry) {
    clearPeerDisconnectTimer(entry)
    entry.pc.onicecandidate = null
    entry.pc.ontrack = null
    entry.pc.onconnectionstatechange = null
    entry.pc.oniceconnectionstatechange = null
    entry.pc.close()
  }

  function sendSignal(to: string, type: string, data: unknown, allowRetry = true) {
    const from = selfId.value
    if (!from) return
    const payload: CallSignalPayload = { from, to, type, data }
    const critical =
      type === CallSignalType.offer ||
      type === CallSignalType.answer ||
      type === CallSignalType.announce
    callSocket.signal(payload, (ack) => {
      if (ack.ok) return
      console.warn('[call] falha ao retransmitir sinal', {
        type,
        to,
        error: ack.error,
        code: ack.code,
      })
      if (allowRetry && critical && ack.code !== 'PEER_NOT_IN_ROOM' && phase.value === 'active') {
        setTimeout(() => {
          if (phase.value === 'active') sendSignal(to, type, data, false)
        }, 400)
      }
    })
  }

  function setPeerSharing(userId: string, active: boolean) {
    const has = sharingPeers.value.includes(userId)
    if (active && !has) sharingPeers.value = [...sharingPeers.value, userId]
    if (!active && has) sharingPeers.value = sharingPeers.value.filter((id) => id !== userId)
    if (!active) setPeerPresentationAudio(userId, false)
  }

  function setPeerPresentationAudio(userId: string, active: boolean) {
    const has = presentationAudioPeers.value.includes(userId)
    if (active && !has) {
      presentationAudioPeers.value = [...presentationAudioPeers.value, userId]
    }
    if (!active && has) {
      presentationAudioPeers.value = presentationAudioPeers.value.filter((id) => id !== userId)
    }
  }

  function hasPresentationAudio(userId: string): boolean {
    return presentationAudioPeers.value.includes(userId)
  }

  function persistAudioPreferences() {
    if (typeof localStorage === 'undefined') return
    try {
      localStorage.setItem(AUDIO_PREFS_STORAGE_KEY, JSON.stringify(audioPreferences.value))
    } catch {
    }
  }

  function audioPref(userId: string): CallAudioPreference {
    return audioPreferences.value[userId] ?? { ...DEFAULT_AUDIO_PREFERENCE }
  }

  function updateAudioPreference(
    userId: string,
    patch: Partial<CallAudioPreference>,
  ): void {
    if (!userId) return
    const current = audioPref(userId)
    audioPreferences.value = {
      ...audioPreferences.value,
      [userId]: { ...current, ...patch },
    }
    persistAudioPreferences()
  }

  function setUserVolume(userId: string, source: CallAudioSource, volume: number): void {
    const clamped = clampVolume(volume, 1)
    if (source === 'mic') {
      updateAudioPreference(userId, {
        micVolume: clamped,
        ...(clamped > 0 ? { micMuted: false } : {}),
      })
    } else {
      updateAudioPreference(userId, {
        presentationVolume: clamped,
        ...(clamped > 0 ? { presentationMuted: false } : {}),
      })
    }
  }

  function toggleUserMuted(userId: string, source: CallAudioSource): void {
    const pref = audioPref(userId)
    if (source === 'mic') {
      const effectivelyMuted = pref.micMuted || pref.micVolume <= 0
      updateAudioPreference(userId, {
        micMuted: !effectivelyMuted,
        ...(effectivelyMuted && pref.micVolume <= 0 ? { micVolume: 0.5 } : {}),
      })
      playUiSound(effectivelyMuted ? 'audio-unmute' : 'audio-mute')
    } else {
      const effectivelyMuted = pref.presentationMuted || pref.presentationVolume <= 0
      updateAudioPreference(userId, {
        presentationMuted: !effectivelyMuted,
        ...(effectivelyMuted && pref.presentationVolume <= 0
          ? { presentationVolume: 0.5 }
          : {}),
      })
      playUiSound(effectivelyMuted ? 'audio-unmute' : 'audio-mute')
    }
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
      disposePeerEntry(entry)
      peers.delete(userId)
    }
    setPeerConnectionState(userId, null)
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
    if (remoteAudioTracks.value[userId]) {
      const nextAudio = { ...remoteAudioTracks.value }
      delete nextAudio[userId]
      remoteAudioTracks.value = nextAudio
    }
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
    if (inCurrentCall) {
      applyCallStartedAt(update.startedAt, true)
    }
    if (!inCurrentCall) return
    const previousRemote = new Set(
      participants.value.filter((id) => id && id !== selfId.value),
    )
    const roster = new Set<string>([selfId.value, ...update.participants.map((p) => p.userId)])
    for (const existing of [...participants.value, ...peers.keys()]) {
      if (existing && existing !== selfId.value && !roster.has(existing)) {
        removeParticipant(existing)
      }
    }
    participants.value = [...roster]
    if (phase.value === 'active') {
      const nextRemote = [...roster].filter((id) => id && id !== selfId.value)
      const joined = nextRemote.some((id) => !previousRemote.has(id))
      const left = [...previousRemote].some((id) => !roster.has(id))
      if (joined) playUiSound('participant-join')
      else if (left) playUiSound('participant-leave')
    }
  }

  async function loadGuildParticipants(targetGuildId: string): Promise<void> {
    if (!targetGuildId) return
    bind()
    const channels = await fetchGuildCallParticipants(targetGuildId)
    participantsByChannel.value = { ...participantsByChannel.value, ...channels }
  }

  // ---- Chat exclusivo da chamada ----

  function registerIncomingCallChat(raw: CallChatMessage) {
    if (phase.value !== 'active') return
    if (raw.userId === selfId.value) return
    playNotificationSound('call-message', {
      status: useAuthStore().user?.status,
    })
    if (!callChatOpen.value) {
      callChatUnread.value += 1
      callChatNotice.value = raw
    }
  }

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
      registerIncomingCallChat(mapped)
    }
    chatSending.value = Object.keys(pendingChatByClientId.value).length > 0
  }

  function markCallChatRead() {
    callChatUnread.value = 0
    callChatNotice.value = null
  }

  function dismissCallChatNotice() {
    callChatNotice.value = null
  }

  function setCallChatOpen(open: boolean) {
    callChatOpen.value = open
    if (open) markCallChatRead()
  }

  function sendCallEntry(
    content: string,
    audio?: AudioAttachment,
    attachments?: MediaAttachmentPayload[],
  ): boolean {
    const text = content.trim()
    const mediaList = attachments ?? []
    if ((!text && !audio && !mediaList.length) || phase.value !== 'active') return false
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
      ...(audio
        ? {
            kind: 'AUDIO',
            audioUrl: audio.url,
            audioDurationMs: audio.durationMs,
          }
        : {}),
      ...(mediaList.length
        ? {
            kind: mediaList.some((m) => m.type === 'VIDEO') ? 'VIDEO' : 'IMAGE',
            attachments: mediaList,
          }
        : {}),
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
      callSocket.sendChat(
        {
          content: text,
          clientMessageId,
          ...(audio ? { audio } : {}),
          ...(mediaList.length ? { attachments: mediaList } : {}),
        },
        (ack) => {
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
        },
      )
    } catch {
      markFailed('Conexão indisponível para enviar mensagem.')
    }
    return true
  }

  function sendCallChat(content: string): boolean {
    return sendCallEntry(content)
  }

  function sendCallAudio(audio: AudioAttachment): boolean {
    return sendCallEntry('', audio)
  }

  function sendCallMedia(attachments: MediaAttachmentPayload[], caption = ''): boolean {
    return sendCallEntry(caption, undefined, attachments)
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

  function registerRemoteTrack(
    userId: string,
    entry: PeerEntry,
    track: MediaStreamTrack,
    transceiver?: RTCRtpTransceiver,
  ) {
    if (isScreenTrack(userId, entry.pc, track, transceiver)) {
      const camStream = remoteStreams.value[userId]
      if (camStream?.getTracks().some((item) => item.id === track.id)) {
        remoteStreams.value = {
          ...remoteStreams.value,
          [userId]: new MediaStream(camStream.getTracks().filter((item) => item.id !== track.id)),
        }
      }
      const screen = remoteScreenStreams.value[userId]
      const screenTracks = screen ? screen.getTracks() : []
      if (!screenTracks.some((item) => item.id === track.id)) {
        remoteScreenStreams.value = {
          ...remoteScreenStreams.value,
          [userId]: new MediaStream([...screenTracks, track]),
        }
      } else if (!screen) {
        remoteScreenStreams.value = {
          ...remoteScreenStreams.value,
          [userId]: new MediaStream([track]),
        }
      }
      return
    }

    const current = remoteStreams.value[userId]
    const existingTracks = current ? current.getTracks() : []
    if (!existingTracks.some((item) => item.id === track.id)) {
      remoteStreams.value = {
        ...remoteStreams.value,
        [userId]: new MediaStream([...existingTracks, track]),
      }
    } else if (!current) {
      remoteStreams.value = { ...remoteStreams.value, [userId]: new MediaStream([track]) }
    }

    if (track.kind !== 'audio') return
    const currentAudio = remoteAudioTracks.value[userId] ?? {
      mic: null,
      presentation: null,
    }
    const isPresentation = Boolean(
      entry.screenAudioTransceiver && transceiver === entry.screenAudioTransceiver,
    )
    const next: RemoteAudioTracks = {
      mic: isPresentation ? currentAudio.mic : track,
      presentation: isPresentation ? track : currentAudio.presentation,
    }
    remoteAudioTracks.value = { ...remoteAudioTracks.value, [userId]: next }
  }

  function syncRemoteTracks(userId: string, entry: PeerEntry) {
    entry.pc.getTransceivers().forEach((transceiver) => {
      const track = transceiver.receiver.track
      if (track) registerRemoteTrack(userId, entry, track, transceiver)
    })
  }

  function ensureLocalTransceivers(entry: PeerEntry) {
    if (
      entry.micTransceiver &&
      entry.videoTransceiver &&
      entry.screenVideoTransceiver &&
      entry.screenAudioTransceiver
    ) {
      return
    }
    const stream = localStream.value
    const micTrack = stream?.getAudioTracks()[0] ?? null
    const videoTrack = stream?.getVideoTracks()[0] ?? null
    const screenVideoTrack = sharing.value
      ? (screenStream.value?.getVideoTracks()[0] ?? null)
      : null
    const screenAudioTrack = sharing.value
      ? (screenStream.value?.getAudioTracks()[0] ?? null)
      : null

    entry.micTransceiver = entry.pc.addTransceiver(micTrack ?? 'audio', {
      direction: 'sendrecv',
    })
    entry.screenAudioTransceiver = entry.pc.addTransceiver(screenAudioTrack ?? 'audio', {
      direction: 'sendrecv',
    })
    entry.videoTransceiver = entry.pc.addTransceiver(videoTrack ?? 'video', {
      direction: 'sendrecv',
    })
    entry.screenVideoTransceiver = entry.pc.addTransceiver(screenVideoTrack ?? 'video', {
      direction: 'sendrecv',
    })
  }

  async function bindAnswererTransceivers(entry: PeerEntry) {
    const transceivers = entry.pc.getTransceivers()
    const audioTransceivers = transceivers.filter(
      (t) => t.receiver.track?.kind === 'audio' || t.sender.track?.kind === 'audio',
    )
    const videoTransceivers = transceivers.filter(
      (t) => t.receiver.track?.kind === 'video' || t.sender.track?.kind === 'video',
    )

    entry.micTransceiver = audioTransceivers[0] ?? entry.micTransceiver
    entry.screenAudioTransceiver = audioTransceivers[1] ?? entry.screenAudioTransceiver
    entry.videoTransceiver = videoTransceivers[0] ?? entry.videoTransceiver
    entry.screenVideoTransceiver = videoTransceivers[1] ?? entry.screenVideoTransceiver

    const stream = localStream.value
    const micTrack = stream?.getAudioTracks()[0] ?? null
    const videoTrack = stream?.getVideoTracks()[0] ?? null
    const screenVideoTrack = sharing.value
      ? (screenStream.value?.getVideoTracks()[0] ?? null)
      : null
    const screenAudioTrack = sharing.value
      ? (screenStream.value?.getAudioTracks()[0] ?? null)
      : null

    const pairs: Array<[RTCRtpTransceiver | null, MediaStreamTrack | null]> = [
      [entry.micTransceiver, micTrack],
      [entry.videoTransceiver, videoTrack],
      [entry.screenVideoTransceiver, screenVideoTrack],
      [entry.screenAudioTransceiver, screenAudioTrack],
    ]
    for (const [transceiver, track] of pairs) {
      if (!transceiver) continue
      if (transceiver.direction === 'recvonly' || transceiver.direction === 'inactive') {
        transceiver.direction = 'sendrecv'
      }
      if (track) {
        await transceiver.sender.replaceTrack(track).catch(() => undefined)
      }
    }
  }

  function ensurePeer(userId: string, createTransceivers = false): PeerEntry {
    const existing = peers.get(userId)
    if (existing) {
      if (createTransceivers) ensureLocalTransceivers(existing)
      return existing
    }

    const pc = createPeerConnection(iceServers.value)
    const entry: PeerEntry = {
      pc,
      pendingIce: [],
      remoteReady: false,
      micTransceiver: null,
      videoTransceiver: null,
      screenVideoTransceiver: null,
      screenAudioTransceiver: null,
      recoveryAttempts: 0,
      disconnectTimer: null,
      recovering: false,
    }
    if (createTransceivers) ensureLocalTransceivers(entry)
    peers.set(userId, entry)
    setPeerConnectionState(userId, 'connecting')

    pc.onicecandidate = (event) => {
      if (event.candidate) {
        sendSignal(userId, CallSignalType.ice, event.candidate.toJSON())
      }
    }

    pc.ontrack = (event) => {
      registerRemoteTrack(userId, entry, event.track, event.transceiver)
    }

    pc.onconnectionstatechange = () => {
      if (peers.get(userId) !== entry) return
      const state = pc.connectionState
      if (state === 'connected') {
        clearPeerDisconnectTimer(entry)
        entry.recoveryAttempts = 0
        entry.recovering = false
        setPeerConnectionState(userId, 'connected')
        return
      }
      if (state === 'disconnected') {
        setPeerConnectionState(userId, 'reconnecting')
        clearPeerDisconnectTimer(entry)
        entry.disconnectTimer = setTimeout(() => {
          entry.disconnectTimer = null
          if (
            peers.get(userId) === entry &&
            (pc.connectionState === 'disconnected' || pc.connectionState === 'failed')
          ) {
            void recoverPeerConnection(userId)
          }
        }, 3500)
        return
      }
      if (state === 'failed') {
        clearPeerDisconnectTimer(entry)
        void recoverPeerConnection(userId)
      }
    }

    pc.oniceconnectionstatechange = () => {
      if (peers.get(userId) !== entry) return
      if (pc.iceConnectionState === 'failed') {
        clearPeerDisconnectTimer(entry)
        void recoverPeerConnection(userId)
      }
    }

    return entry
  }

  async function recoverPeerConnection(userId: string) {
    if (phase.value !== 'active' || !participants.value.includes(userId)) return
    const entry = peers.get(userId)
    if (!entry || entry.recovering) return

    entry.recovering = true
    entry.recoveryAttempts += 1
    const attempt = entry.recoveryAttempts
    const hasTurn = iceServers.value.some((server) => {
      const urls = Array.isArray(server.urls) ? server.urls : [server.urls]
      return urls.some((u) => String(u).toLowerCase().startsWith('turn'))
    })

    console.warn('[call] falha de conexão WebRTC com peer; tentando recuperar', {
      userId,
      attempt,
      hasTurn,
    })

    try {
      if (attempt <= 1) {
        setPeerConnectionState(userId, 'reconnecting')
        if (selfId.value && selfId.value > userId) {
          entry.pc.restartIce?.()
          await createOffer(userId, { iceRestart: true })
        } else {
          const screenTrackId = sharing.value
            ? screenStream.value?.getVideoTracks()[0]?.id
            : undefined
          sendSignal(userId, CallSignalType.announce, {
            iceRestart: true,
            sharing: sharing.value,
            hasAudio: Boolean(screenStream.value?.getAudioTracks().length),
            ...(screenTrackId ? { screenTrackId } : {}),
          })
        }
        return
      }

      if (attempt <= 3) {
        setPeerConnectionState(userId, 'reconnecting')
        disposePeerEntry(entry)
        peers.delete(userId)
        announcedTo.delete(userId)
        const fresh = ensurePeer(userId)
        fresh.recoveryAttempts = attempt
        const screenTrackId = sharing.value
          ? screenStream.value?.getVideoTracks()[0]?.id
          : undefined
        sendSignal(userId, CallSignalType.announce, {
          iceRestart: true,
          sharing: sharing.value,
          hasAudio: Boolean(screenStream.value?.getAudioTracks().length),
          ...(screenTrackId ? { screenTrackId } : {}),
        })
        if (selfId.value && selfId.value > userId) {
          await createOffer(userId, { iceRestart: true })
        }
        return
      }

      const channels = await fetchGuildCallParticipants(guildId.value)
      const activeRoster = channels[channelId.value]
      if (activeRoster && !activeRoster.some((p) => p.userId === userId)) {
        removeParticipant(userId)
        return
      }
      setPeerConnectionState(userId, 'failed')
    } finally {
      const current = peers.get(userId)
      if (current) current.recovering = false
    }
  }

  async function createOffer(userId: string, options?: { iceRestart?: boolean }) {
    const entry = ensurePeer(userId, true)
    if (entry.pc.signalingState !== 'stable') return
    try {
      const offer = await entry.pc.createOffer(options)
      await entry.pc.setLocalDescription(offer)
      sendSignal(userId, CallSignalType.offer, entry.pc.localDescription?.toJSON())
    } catch {
      error.value = 'Falha ao negociar a conexão com outro participante.'
    }
  }

  async function handleOffer(from: string, data: unknown) {
    const description = data as RTCSessionDescriptionInit | null
    if (!description?.sdp) return
    const entry = ensurePeer(from, false)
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
      syncRemoteTracks(from, entry)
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
      syncRemoteTracks(from, entry)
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
      if (entry) syncRemoteTracks(userId, entry)
    } else if (!data.sharing) {
      remoteScreenTrackIds.delete(userId)
      if (remoteScreenStreams.value[userId]) {
        const next = { ...remoteScreenStreams.value }
        delete next[userId]
        remoteScreenStreams.value = next
      }
    }
    setPeerSharing(userId, data.sharing)
    setPeerPresentationAudio(userId, data.sharing && Boolean(data.hasAudio))
  }

  function handleAnnounce(from: string, data: CallSignalData) {
    addParticipant(from)
    ensurePeer(from)
    applyRemoteShareState(from, data)
    const forceIceRestart = Boolean(data?.iceRestart)
    // Responde uma única vez para o recém-chegado descobrir os peers existentes,
    // ou quando o peer remoto pede ICE restart explícito.
    if (!announcedTo.has(from) || forceIceRestart) {
      announcedTo.add(from)
      const screenTrackId = sharing.value
        ? screenStream.value?.getVideoTracks()[0]?.id
        : undefined
      sendSignal(from, CallSignalType.announce, {
        reply: true,
        sharing: sharing.value,
        hasAudio: Boolean(screenStream.value?.getAudioTracks().length),
        ...(screenTrackId ? { screenTrackId } : {}),
      })
    }
    // Regra determinística anti-glare: só o maior userId inicia a oferta.
    if (selfId.value && selfId.value > from) {
      void createOffer(from, forceIceRestart ? { iceRestart: true } : undefined)
    }
  }

  function handleShare(from: string, data: CallSignalData) {
    if (typeof data?.sharing !== 'boolean') return
    const wasSharing = sharingPeers.value.includes(from)
    applyRemoteShareState(from, data)
    if (phase.value === 'active' && data.sharing !== wasSharing) {
      playUiSound(data.sharing ? 'screen-share-start' : 'screen-share-stop')
    }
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

  async function rejoinCallRoom() {
    if (rejoiningCall || phase.value !== 'active') return
    if (!guildId.value || !channelId.value || !selfId.value) return
    rejoiningCall = true
    // O socket reconectou com outro socket.id: o backend já removeu a presença
    // antiga e os peers precisam ser recriados do zero.
    closeAllPeers()
    announcedTo.clear()
    const payload: CallJoinPayload = {
      guildId: guildId.value,
      channelId: channelId.value,
      userId: selfId.value,
    }
    callSocket.join(payload, (ack: CallAck) => {
      rejoiningCall = false
      if (phase.value !== 'active') return
      if (!ack.ok) {
        error.value = ack.error ?? 'Não foi possível reconectar à chamada.'
        return
      }
      error.value = ''
      applyCallStartedAt(ack.startedAt, true)
      room.value = ack.room ?? room.value
      const roster = ack.participants ?? []
      participantsByChannel.value = {
        ...participantsByChannel.value,
        [channelId.value]: roster,
      }
      participants.value = [...new Set([selfId.value, ...roster.map((p) => p.userId)])]
      const screenTrackId = sharing.value
        ? screenStream.value?.getVideoTracks()[0]?.id
        : undefined
      sendSignal('*', CallSignalType.announce, {
        joined: true,
        sharing: sharing.value,
        hasAudio: Boolean(screenStream.value?.getAudioTracks().length),
        ...(screenTrackId ? { screenTrackId } : {}),
      })
    })
  }

  function bind() {
    if (unsubscribers.length > 0) return
    unsubscribers = [
      callSocket.onSignal(handleSignal),
      callSocket.onParticipants(applyParticipantsUpdate),
      callSocket.onChatMessage(upsertCallChat),
      callSocket.onStatus((status) => {
        const previous = lastCallConnectionStatus
        lastCallConnectionStatus = status
        if (status !== 'connected') rejoiningCall = false
        if (status === 'error' && (phase.value === 'active' || phase.value === 'connecting')) {
          error.value = 'Conexão da chamada instável. Tentando reconectar...'
        }
        if (status === 'connected') {
          if (previous && previous !== 'connected' && phase.value === 'active' && room.value) {
            void rejoinCallRoom()
          } else if (phase.value === 'connecting' && room.value) {
            // Reconexão do socket no meio do join: o ack pode ter se perdido.
            phase.value = 'active'
          }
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
      disposePeerEntry(entry)
    })
    peers.clear()
    peerConnectionStates.value = {}
    remoteStreams.value = {}
    remoteScreenStreams.value = {}
    remoteScreenTrackIds.clear()
    remoteAudioTracks.value = {}
  }

  function persistNoiseSuppressionPreference() {
    if (typeof localStorage === 'undefined') return
    try {
      localStorage.setItem(
        NOISE_SUPPRESSION_STORAGE_KEY,
        noiseSuppressionEnabled.value ? '1' : '0',
      )
    } catch {
    }
  }

  function persistNoiseSuppressionPreset() {
    if (typeof localStorage === 'undefined') return
    try {
      localStorage.setItem(NOISE_PRESET_STORAGE_KEY, noiseSuppressionPreset.value)
    } catch {
    }
  }

  function clearNoiseGraph() {
    noiseGraphRequest += 1
    noiseGraph?.destroy()
    noiseGraph = null
    noiseSuppressionActive.value = false
  }

  async function createActiveNoiseGraph(): Promise<NoiseSuppressionGraph | null> {
    const raw = rawLocalStream.value
    if (!raw || !noiseSuppressionSupported.value) return null
    const requestId = ++noiseGraphRequest
    const graph = await createNoiseSuppressionGraph(
      raw,
      NOISE_SUPPRESSION_PRESETS[noiseSuppressionPreset.value],
    )
    // Toggle/desligamento durante o carregamento assíncrono do WASM: descarta.
    if (requestId !== noiseGraphRequest || !noiseSuppressionEnabled.value) {
      graph?.destroy()
      return null
    }
    if (!graph) {
      noiseSuppressionActive.value = Boolean(noiseGraph)
      return null
    }
    noiseGraph?.destroy()
    noiseGraph = graph
    noiseSuppressionActive.value = true
    return graph
  }

  async function replaceOutgoingMic(track: MediaStreamTrack | null) {
    for (const [, entry] of peers.entries()) {
      const sender = entry.micTransceiver?.sender
      if (!sender) continue
      try {
        await sender.replaceTrack(track)
      } catch {
      }
    }
  }

  async function setNoiseSuppressionEnabled(enabled: boolean) {
    if (noiseSuppressionEnabled.value === enabled) return
    noiseSuppressionEnabled.value = enabled
    persistNoiseSuppressionPreference()
    playUiSound(enabled ? 'noise-suppression-on' : 'noise-suppression-off')
    const raw = rawLocalStream.value
    if (!raw) return

    if (!enabled) {
      clearNoiseGraph()
      localStream.value = raw
      const rawTrack = raw.getAudioTracks()[0] ?? null
      if (rawTrack) rawTrack.enabled = micOn.value
      await replaceOutgoingMic(rawTrack)
      return
    }

    const graph = await createActiveNoiseGraph()
    if (!graph) return
    if (!noiseSuppressionEnabled.value) {
      clearNoiseGraph()
      localStream.value = raw
      return
    }
    graph.processedTrack.enabled = micOn.value
    localStream.value = graph.stream
    await replaceOutgoingMic(graph.processedTrack)
  }

  function toggleNoiseSuppression() {
    void setNoiseSuppressionEnabled(!noiseSuppressionEnabled.value)
  }

  async function setNoiseSuppressionPreset(preset: NoiseSuppressionPreset) {
    if (!(preset in NOISE_SUPPRESSION_PRESETS) || noiseSuppressionPreset.value === preset) {
      return
    }
    noiseSuppressionPreset.value = preset
    persistNoiseSuppressionPreset()
    if (!noiseSuppressionEnabled.value || !noiseSuppressionSupported.value) return
    const raw = rawLocalStream.value
    if (!raw) return
    const graph = await createActiveNoiseGraph()
    if (!graph || !noiseSuppressionEnabled.value) return
    graph.processedTrack.enabled = micOn.value
    localStream.value = graph.stream
    await replaceOutgoingMic(graph.processedTrack)
  }

  function releaseMedia() {
    rejoiningCall = false
    clearNoiseGraph()
    stopStream(screenStream.value)
    if (localStream.value && localStream.value !== rawLocalStream.value) {
      stopStream(localStream.value)
    }
    stopStream(rawLocalStream.value)
    localStream.value = null
    rawLocalStream.value = null
    screenStream.value = null
    sharing.value = false
  }

  function resetTransientCallState() {
    closeAllPeers()
    announcedTo.clear()
    releaseMedia()
    detector.stop()
    sharingPeers.value = []
    presentationAudioPeers.value = []
    speaking.value = {}
    callChat.value = []
    callChatUnread.value = 0
    callChatOpen.value = false
    callChatNotice.value = null
    chatSending.value = false
    chatError.value = ''
    pendingChatByClientId.value = {}
    error.value = ''
    mediaError.value = ''
    startedAt.value = null
  }

  async function prepareMedia(): Promise<boolean> {
    mediaError.value = ''
    // Câmera começa desligada: só pedimos o microfone ao entrar; a câmera é
    // adquirida sob demanda no primeiro toggleCam().
    try {
      rawLocalStream.value = await requestLocalMedia({ audio: true, video: false })
    } catch (audioErr) {
      mediaError.value =
        audioErr instanceof Error
          ? audioErr.message
          : 'Não foi possível acessar o microfone.'
      return false
    }
    micOn.value = isTrackEnabled(rawLocalStream.value, 'audio')
    camOn.value = false
    localStream.value = rawLocalStream.value
    // RNNoise é opcional: se o navegador não suportar ou o WASM falhar, segue com o mic original.
    if (noiseSuppressionEnabled.value) {
      const graph = await createActiveNoiseGraph()
      if (graph) {
        graph.processedTrack.enabled = micOn.value
        localStream.value = graph.stream
      }
    }
    return true
  }

  function applyCallStartedAt(raw?: string | null, preserveIfMissing = false) {
    if (raw) {
      const parsed = Date.parse(raw)
      if (Number.isFinite(parsed)) {
        startedAt.value = parsed
        return
      }
    }
    if (!preserveIfMissing || startedAt.value === null) {
      startedAt.value = Date.now()
    }
  }

  function fail(message: string) {
    clearJoinTimer()
    error.value = message
    phase.value = 'ended'
    startedAt.value = null
    closeAllPeers()
    releaseMedia()
    detector.stop()
    speaking.value = {}
    sharingPeers.value = []
    presentationAudioPeers.value = []
  }

  async function start(targetGuildId: string, targetChannelId: string) {
    unlockUiSounds()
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
    callChatUnread.value = 0
    callChatOpen.value = false
    callChatNotice.value = null
    pendingChatByClientId.value = {}
    chatSending.value = false
    chatError.value = ''
    sharingPeers.value = []
    presentationAudioPeers.value = []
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
      applyCallStartedAt(ack.startedAt)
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
      playUiSound('call-join')
      // Anuncia presença (e estado de share) para os peers que já estão na room.
      sendSignal('*', CallSignalType.announce, { joined: true, sharing: sharing.value })
    })
  }

  function end() {
    clearJoinTimer()
    if (phase.value === 'active') playUiSound('call-leave')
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
    startedAt.value = null
    guildId.value = ''
    channelId.value = ''
    room.value = ''
    participants.value = []
    micOn.value = true
    camOn.value = false
    sharingPeers.value = []
    presentationAudioPeers.value = []
    speaking.value = {}
    callChat.value = []
    callChatUnread.value = 0
    callChatOpen.value = false
    callChatNotice.value = null
    chatSending.value = false
    chatError.value = ''
    pendingChatByClientId.value = {}
    error.value = ''
    mediaError.value = ''
    startedAt.value = null
  }

  function toggleMic() {
    if (!localStream.value?.getAudioTracks().length) return
    micOn.value = !micOn.value
    setTrackEnabled(localStream.value, 'audio', micOn.value)
    playUiSound(micOn.value ? 'mic-unmute' : 'mic-mute')
  }

  async function toggleCam() {
    if (camTogglePending) return
    const raw = rawLocalStream.value
    if (!raw) return

    if (camOn.value) {
      camOn.value = false
      setTrackEnabled(localStream.value, 'video', false)
      setTrackEnabled(raw, 'video', false)
      playUiSound('camera-off')
      return
    }

    camTogglePending = true
    try {
      let videoTrack = raw.getVideoTracks()[0] ?? null
      if (!videoTrack) {
        // Câmera desligada por padrão: adquire o vídeo apenas quando o usuário liga.
        const camStream = await requestLocalMedia({ audio: false, video: true })
        videoTrack = camStream.getVideoTracks()[0] ?? null
        if (!videoTrack) return
        raw.addTrack(videoTrack)
        const current = localStream.value ?? raw
        if (!current.getVideoTracks().some((track) => track.id === videoTrack!.id)) {
          // Reatribui para disparar os watchers/computed (shallowRef não observa addTrack).
          localStream.value = new MediaStream([...current.getTracks(), videoTrack])
        }
      }
      videoTrack.enabled = true
      camOn.value = true
      await replaceOutgoingVideo(videoTrack)
      playUiSound('camera-on')
    } catch (err) {
      mediaError.value =
        err instanceof Error ? err.message : 'Não foi possível acessar a câmera.'
    } finally {
      camTogglePending = false
    }
  }

  async function replaceOutgoingVideo(track: MediaStreamTrack | null) {
    for (const [, entry] of peers.entries()) {
      const sender = entry.videoTransceiver?.sender
      if (!sender) continue
      try {
        await sender.replaceTrack(track)
      } catch {
      }
    }
  }

  async function replaceOutgoingScreen(
    videoTrack: MediaStreamTrack | null,
    audioTrack: MediaStreamTrack | null,
  ) {
    for (const [, entry] of peers.entries()) {
      if (entry.screenVideoTransceiver) {
        await entry.screenVideoTransceiver.sender.replaceTrack(videoTrack).catch(() => undefined)
      }
      if (entry.screenAudioTransceiver) {
        await entry.screenAudioTransceiver.sender.replaceTrack(audioTrack).catch(() => undefined)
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
    const screenAudioTrack = screenStream.value.getAudioTracks()[0] ?? null
    sharing.value = true
    videoTrack.addEventListener('ended', () => {
      void stopScreenShare()
    })
    await replaceOutgoingScreen(videoTrack, screenAudioTrack)
    sendSignal('*', CallSignalType.share, {
      sharing: true,
      hasAudio: Boolean(screenAudioTrack),
      screenTrackId: videoTrack.id,
    })
    playUiSound('screen-share-start')
  }

  async function stopScreenShare() {
    if (!sharing.value) return
    stopStream(screenStream.value)
    screenStream.value = null
    sharing.value = false
    sendSignal('*', CallSignalType.share, { sharing: false, hasAudio: false })
    playUiSound('screen-share-stop')
    await replaceOutgoingScreen(null, null)
  }

  return {
    phase,
    startedAt,
    guildId,
    channelId,
    room,
    participants,
    participantsByChannel,
    remoteStreams,
    remoteScreenStreams,
    remoteAudioTracks,
    peerConnectionStates,
    audioPreferences,
    audioPref,
    setUserVolume,
    toggleUserMuted,
    localStream,
    screenStream,
    micOn,
    camOn,
    noiseSuppressionEnabled,
    noiseSuppressionPreset,
    noiseSuppressionSupported,
    noiseSuppressionActive,
    setNoiseSuppressionEnabled,
    setNoiseSuppressionPreset,
    toggleNoiseSuppression,
    sharing,
    sharingPeers,
    speaking,
    callChat,
    callChatUnread,
    callChatNotice,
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
    sendCallAudio,
    sendCallMedia,
    markCallChatRead,
    dismissCallChatNotice,
    setCallChatOpen,
    isSpeaking,
    isSharing,
    hasPresentationAudio,
    start,
    end,
    reset,
    toggleMic,
    toggleCam,
    startScreenShare,
    stopScreenShare,
  }
})
