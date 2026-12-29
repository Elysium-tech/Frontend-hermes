export interface AudioAttachment {
  url: string
  durationMs: number
  mimeType?: string
}

export const AUDIO_PLAYBACK_RATES = [0.5, 1, 1.5, 2] as const
export type AudioPlaybackRate = (typeof AUDIO_PLAYBACK_RATES)[number]
