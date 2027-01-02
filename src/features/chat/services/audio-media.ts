import { api } from '@/services/api'
import type { ApiResponse } from '@/shared/types/api'
import type { AudioAttachment } from '@/shared/types/audio'

export interface UploadedAudio {
  url: string
  mimeType: string
  size: number
}

export async function uploadAudio(blob: Blob): Promise<UploadedAudio> {
  try {
    const { data } = await api.post<ApiResponse<UploadedAudio>>('/media/audio', blob, {
      headers: { 'Content-Type': blob.type || 'audio/webm' },
      timeout: 30_000,
    })
    if (!data.success) {
      throw new Error(data.message || 'Não foi possível enviar o áudio.')
    }
    return data.body
  } catch (err) {
    if (err instanceof Error) throw err
    throw new Error('Não foi possível enviar o áudio.')
  }
}

export function resolveMediaUrl(url?: string | null): string {
  if (!url) return ''
  if (/^(https?:|blob:|data:)/i.test(url)) return url
  const base = (import.meta.env.VITE_API_URL as string | undefined) ?? '/api'
  const normalizedBase = base.replace(/\/$/, '')
  if (url.startsWith('/') && normalizedBase && normalizedBase !== '/') {
    if (url === normalizedBase || url.startsWith(`${normalizedBase}/`)) {
      return url
    }
    return `${normalizedBase}${url}`
  }
  return url
}

export function formatAudioTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00'
  const total = Math.floor(seconds)
  const minutes = Math.floor(total / 60)
  const rest = String(total % 60).padStart(2, '0')
  return `${minutes}:${rest}`
}

export function attachmentFromUpload(
  uploaded: UploadedAudio,
  durationMs: number,
): AudioAttachment {
  return {
    url: uploaded.url,
    durationMs: Math.max(1, Math.round(durationMs)),
    mimeType: uploaded.mimeType,
  }
}
