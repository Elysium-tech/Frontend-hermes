// Serviços de mídia/WebRTC da chamada. O signaling é feito via socket.io
// (call.socket.ts); aqui ficam getUserMedia, getDisplayMedia e peer connection.

import { api } from '@/services/api'
import type { ApiResponse } from '@/shared/types/api'
import type { CallParticipant } from '@/features/calls/types/call.types'

export const DEFAULT_ICE_SERVERS: RTCIceServer[] = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
]

/** Formato devolvido por GET /rtc/ice (backend Forja). */
export interface IceServerConfig {
  urls: string | string[]
  username?: string
  credential?: string
}

export interface RtcIceBody {
  iceServers?: IceServerConfig[]
}

let cachedIceServers: RTCIceServer[] | null = null

function mapIceServers(list: IceServerConfig[]): RTCIceServer[] {
  return list
    .filter((server) =>
      server
        ? Array.isArray(server.urls)
          ? server.urls.length > 0
          : Boolean(server.urls)
        : false,
    )
    .map((server) => ({
      urls: server.urls,
      ...(server.username ? { username: server.username } : {}),
      ...(server.credential ? { credential: server.credential } : {}),
    }))
}

/**
 * Busca a configuração ICE do backend (STUN/TURN) e faz fallback para os STUN
 * públicos quando o endpoint não está disponível. O resultado é cacheado.
 */
export async function fetchIceServers(): Promise<RTCIceServer[]> {
  if (cachedIceServers) return cachedIceServers
  try {
    const { data } = await api.get<ApiResponse<RtcIceBody | IceServerConfig[]>>('/rtc/ice')
    if (data.success) {
      const body = data.body
      const list = Array.isArray(body) ? body : (body?.iceServers ?? [])
      const servers = mapIceServers(list)
      if (servers.length) {
        cachedIceServers = servers
        return servers
      }
    }
  } catch {
    // Endpoint ausente/offline: mantém fallback STUN.
  }
  return DEFAULT_ICE_SERVERS
}

/** Busca quem está em cada call da guild (pré-visualização antes de entrar). */
export async function fetchGuildCallParticipants(
  guildId: string,
): Promise<Record<string, CallParticipant[]>> {
  try {
    const { data } = await api.get<ApiResponse<{ channels: Record<string, CallParticipant[]> }>>(
      `/guilds/${encodeURIComponent(guildId)}/call-participants`,
    )
    return data.success ? (data.body?.channels ?? {}) : {}
  } catch {
    return {}
  }
}

export interface LocalMediaOptions {
  audio: boolean
  video: boolean
}

export class MediaPermissionError extends Error {
  code: 'denied' | 'not-found' | 'busy' | 'unsupported' | 'unknown'

  constructor(code: MediaPermissionError['code'], message: string) {
    super(message)
    this.name = 'MediaPermissionError'
    this.code = code
  }
}

function toMediaError(err: unknown): MediaPermissionError {
  const name = err instanceof DOMException ? err.name : ''
  if (name === 'NotAllowedError' || name === 'SecurityError') {
    return new MediaPermissionError('denied', 'Permissão de microfone/câmera negada. Libere o acesso no navegador.')
  }
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
    return new MediaPermissionError('not-found', 'Nenhum microfone/câmera encontrado neste dispositivo.')
  }
  if (name === 'NotReadableError' || name === 'TrackStartError') {
    return new MediaPermissionError('busy', 'Dispositivo em uso por outro aplicativo.')
  }
  return new MediaPermissionError('unknown', 'Não foi possível acessar seus dispositivos de áudio/vídeo.')
}

/** Constraints nativas de áudio habilitadas explicitamente na captura do microfone. */
export const LOCAL_AUDIO_CONSTRAINTS: MediaTrackConstraints = {
  echoCancellation: true,
  noiseSuppression: true,
  autoGainControl: true,
}

export async function requestLocalMedia(options: LocalMediaOptions): Promise<MediaStream> {
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new MediaPermissionError('unsupported', 'Seu navegador não suporta captura de áudio/vídeo.')
  }
  const video = options.video ? { width: { ideal: 1280 }, height: { ideal: 720 } } : false
  try {
    return await navigator.mediaDevices.getUserMedia({
      audio: options.audio ? { ...LOCAL_AUDIO_CONSTRAINTS } : false,
      video,
    })
  } catch (err) {
    const name = err instanceof DOMException ? err.name : ''
    if (options.audio && (name === 'OverconstrainedError' || name === 'TypeError')) {
      // Navegador antigo sem suporte a alguma constraint nativa: mantém o áudio simples.
      try {
        return await navigator.mediaDevices.getUserMedia({
          audio: true,
          video,
        })
      } catch (fallbackErr) {
        throw toMediaError(fallbackErr)
      }
    }
    throw toMediaError(err)
  }
}

export async function requestDisplayMedia(): Promise<MediaStream> {
  if (!navigator.mediaDevices?.getDisplayMedia) {
    throw new MediaPermissionError('unsupported', 'Seu navegador não suporta compartilhamento de tela.')
  }
  try {
    return await navigator.mediaDevices.getDisplayMedia({
      video: true,
      audio: {
        echoCancellation: false,
        noiseSuppression: false,
        autoGainControl: false,
      },
    })
  } catch (err) {
    const name = err instanceof DOMException ? err.name : ''
    if (name === 'TypeError' || name === 'NotSupportedError' || name === 'OverconstrainedError') {
      try {
        return await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false })
      } catch (fallbackErr) {
        throw toMediaError(fallbackErr)
      }
    }
    throw toMediaError(err)
  }
}

export function createPeerConnection(iceServers: RTCIceServer[] = DEFAULT_ICE_SERVERS): RTCPeerConnection {
  return new RTCPeerConnection({ iceServers })
}

export function stopStream(stream: MediaStream | null | undefined) {
  stream?.getTracks().forEach((track) => track.stop())
}

export function setTrackEnabled(stream: MediaStream | null, kind: 'audio' | 'video', enabled: boolean) {
  const tracks = kind === 'audio' ? stream?.getAudioTracks() : stream?.getVideoTracks()
  tracks?.forEach((track) => {
    track.enabled = enabled
  })
}

export function isTrackEnabled(stream: MediaStream | null, kind: 'audio' | 'video'): boolean {
  const tracks = kind === 'audio' ? stream?.getAudioTracks() : stream?.getVideoTracks()
  return Boolean(tracks?.length && tracks.every((track) => track.enabled))
}
