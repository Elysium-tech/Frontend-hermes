import { api } from '@/services/api'
import type { ApiResponse } from '@/shared/types/api'

export const IMAGE_MAX_BYTES = 10 * 1024 * 1024
export const VIDEO_MAX_BYTES = 50 * 1024 * 1024

export const ACCEPTED_IMAGE_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/gif',
  'image/webp',
] as const

export const ACCEPTED_VIDEO_MIME_TYPES = [
  'video/mp4',
  'video/webm',
  'video/quicktime',
] as const

export const IMAGE_FILE_ACCEPT = ACCEPTED_IMAGE_MIME_TYPES.join(',')
export const CHAT_MEDIA_ACCEPT = [...ACCEPTED_IMAGE_MIME_TYPES, ...ACCEPTED_VIDEO_MIME_TYPES].join(
  ',',
)

export interface UploadedMedia {
  url: string
  mimeType: string
  size: number
}

export interface MediaAttachmentPayload {
  type: 'IMAGE' | 'VIDEO'
  url: string
  mimeType: string
  size: number
  width?: number | null
  height?: number | null
  durationMs?: number | null
}

export interface UploadMediaOptions {
  onProgress?: (percent: number) => void
  signal?: AbortSignal
}

export function normalizeUploadMime(file: File): string {
  const mime = (file.type || '').split(';')[0]?.trim().toLowerCase() ?? ''
  if (mime === 'image/jpg') return 'image/jpeg'
  if (mime) return mime
  const ext = file.name.split('.').pop()?.toLowerCase()
  switch (ext) {
    case 'jpg':
    case 'jpeg':
      return 'image/jpeg'
    case 'png':
      return 'image/png'
    case 'gif':
      return 'image/gif'
    case 'webp':
      return 'image/webp'
    case 'mp4':
      return 'video/mp4'
    case 'webm':
      return 'video/webm'
    case 'mov':
      return 'video/quicktime'
    default:
      return ''
  }
}

export function detectMediaKind(file: File): 'IMAGE' | 'VIDEO' | null {
  const mime = normalizeUploadMime(file)
  if ((ACCEPTED_IMAGE_MIME_TYPES as readonly string[]).includes(mime)) return 'IMAGE'
  if ((ACCEPTED_VIDEO_MIME_TYPES as readonly string[]).includes(mime)) return 'VIDEO'
  return null
}

export function validateMediaFile(file: File, expectedKind?: 'IMAGE' | 'VIDEO'): 'IMAGE' | 'VIDEO' {
  const kind = detectMediaKind(file)
  if (!kind) {
    throw new Error(
      expectedKind === 'IMAGE'
        ? 'Formato não suportado. Use JPG, PNG, GIF ou WebP.'
        : 'Formato não suportado. Use imagens (JPG, PNG, GIF, WebP) ou vídeos (MP4, WebM, MOV).',
    )
  }
  if (expectedKind && kind !== expectedKind) {
    throw new Error('Selecione um arquivo de imagem válido (JPG, PNG, GIF ou WebP).')
  }
  if (file.size <= 0) {
    throw new Error('O arquivo selecionado está vazio.')
  }
  const maxBytes = kind === 'IMAGE' ? IMAGE_MAX_BYTES : VIDEO_MAX_BYTES
  if (file.size > maxBytes) {
    const maxMb = Math.round(maxBytes / (1024 * 1024))
    throw new Error(
      kind === 'IMAGE'
        ? `Imagem muito grande (máximo ${maxMb} MB).`
        : `Vídeo muito grande (máximo ${maxMb} MB).`,
    )
  }
  return kind
}

async function readImageDimensions(
  file: File,
): Promise<{ width: number; height: number } | null> {
  if (typeof URL === 'undefined' || typeof Image === 'undefined') return null
  return new Promise((resolve) => {
    const objectUrl = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      URL.revokeObjectURL(objectUrl)
      resolve(
        img.naturalWidth > 0 && img.naturalHeight > 0
          ? { width: img.naturalWidth, height: img.naturalHeight }
          : null,
      )
    }
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl)
      resolve(null)
    }
    img.src = objectUrl
  })
}

async function readVideoMetadata(
  file: File,
): Promise<{ width: number; height: number; durationMs: number | null } | null> {
  if (typeof URL === 'undefined' || typeof document === 'undefined') return null
  return new Promise((resolve) => {
    const objectUrl = URL.createObjectURL(file)
    const video = document.createElement('video')
    video.preload = 'metadata'
    const finish = (value: { width: number; height: number; durationMs: number | null } | null) => {
      URL.revokeObjectURL(objectUrl)
      resolve(value)
    }
    video.onloadedmetadata = () => {
      const durationMs =
        Number.isFinite(video.duration) && video.duration > 0
          ? Math.round(video.duration * 1000)
          : null
      finish(
        video.videoWidth > 0 && video.videoHeight > 0
          ? { width: video.videoWidth, height: video.videoHeight, durationMs }
          : durationMs
            ? { width: 0, height: 0, durationMs }
            : null,
      )
    }
    video.onerror = () => finish(null)
    video.src = objectUrl
  })
}

export async function uploadImage(
  file: File,
  options: UploadMediaOptions = {},
): Promise<MediaAttachmentPayload> {
  validateMediaFile(file, 'IMAGE')
  const mime = normalizeUploadMime(file)
  const dims = await readImageDimensions(file)

  const { data } = await api.post<ApiResponse<UploadedMedia>>('/media/image', file, {
    headers: { 'Content-Type': mime },
    timeout: 60_000,
    signal: options.signal,
    onUploadProgress: (evt) => {
      if (!options.onProgress || !evt.total) return
      options.onProgress(Math.min(100, Math.round((evt.loaded / evt.total) * 100)))
    },
  })

  if (!data.success) {
    throw new Error(data.message || 'Não foi possível enviar a imagem.')
  }

  return {
    type: 'IMAGE',
    url: data.body.url,
    mimeType: data.body.mimeType,
    size: data.body.size,
    width: dims?.width ?? null,
    height: dims?.height ?? null,
  }
}

export async function uploadVideo(
  file: File,
  options: UploadMediaOptions = {},
): Promise<MediaAttachmentPayload> {
  validateMediaFile(file, 'VIDEO')
  const mime = normalizeUploadMime(file)
  const meta = await readVideoMetadata(file)

  const { data } = await api.post<ApiResponse<UploadedMedia>>('/media/video', file, {
    headers: { 'Content-Type': mime },
    timeout: 300_000,
    signal: options.signal,
    onUploadProgress: (evt) => {
      if (!options.onProgress || !evt.total) return
      options.onProgress(Math.min(100, Math.round((evt.loaded / evt.total) * 100)))
    },
  })

  if (!data.success) {
    throw new Error(data.message || 'Não foi possível enviar o vídeo.')
  }

  return {
    type: 'VIDEO',
    url: data.body.url,
    mimeType: data.body.mimeType,
    size: data.body.size,
    width: meta && meta.width > 0 ? meta.width : null,
    height: meta && meta.height > 0 ? meta.height : null,
    durationMs: meta?.durationMs ?? null,
  }
}

export async function uploadChatMedia(
  file: File,
  options: UploadMediaOptions = {},
): Promise<MediaAttachmentPayload> {
  const kind = validateMediaFile(file)
  return kind === 'IMAGE' ? uploadImage(file, options) : uploadVideo(file, options)
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B'
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}
