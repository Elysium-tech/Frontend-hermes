import { ref } from 'vue'

const STORAGE_KEY = 'hermes:ui-sounds'
const NOTIFICATION_STORAGE_KEY = 'hermes:notification-sounds'

type Tone = {
  freq: number
  at: number
  dur: number
  type?: OscillatorType
  gain?: number
  to?: number
}

type SoundDefinition = {
  master: number
  tones: Tone[]
}

export type UiSoundName =
  | 'call-join'
  | 'call-leave'
  | 'participant-join'
  | 'participant-leave'
  | 'mic-mute'
  | 'mic-unmute'
  | 'camera-off'
  | 'camera-on'
  | 'screen-share-start'
  | 'screen-share-stop'
  | 'noise-suppression-on'
  | 'noise-suppression-off'
  | 'ui-sounds-on'
  | 'ui-sounds-off'
  | 'audio-mute'
  | 'audio-unmute'
  | 'call-message'
  | 'message-notification'

export type NotificationSoundName = 'call-message' | 'message-notification'

const SOUNDS: Record<UiSoundName, SoundDefinition> = {
  'call-join': {
    master: 0.3,
    tones: [
      { freq: 523.25, at: 0, dur: 0.12, type: 'triangle', gain: 0.42 },
      { freq: 659.25, at: 0.09, dur: 0.12, type: 'triangle', gain: 0.42 },
      { freq: 783.99, at: 0.18, dur: 0.24, type: 'triangle', gain: 0.45 },
      { freq: 1046.5, at: 0.18, dur: 0.28, type: 'sine', gain: 0.16 },
    ],
  },
  'call-leave': {
    master: 0.27,
    tones: [
      { freq: 659.25, at: 0, dur: 0.12, type: 'triangle', gain: 0.4 },
      { freq: 523.25, at: 0.09, dur: 0.12, type: 'triangle', gain: 0.4 },
      { freq: 392.0, at: 0.18, dur: 0.24, type: 'triangle', gain: 0.42 },
    ],
  },
  'participant-join': {
    master: 0.18,
    tones: [
      { freq: 698.46, at: 0, dur: 0.09, type: 'sine', gain: 0.4 },
      { freq: 880, at: 0.07, dur: 0.16, type: 'sine', gain: 0.4 },
    ],
  },
  'participant-leave': {
    master: 0.17,
    tones: [
      { freq: 698.46, at: 0, dur: 0.09, type: 'sine', gain: 0.38 },
      { freq: 466.16, at: 0.07, dur: 0.18, type: 'sine', gain: 0.38 },
    ],
  },
  'mic-mute': {
    master: 0.2,
    tones: [
      { freq: 330, at: 0, dur: 0.08, type: 'sine', gain: 0.42 },
      { freq: 247, at: 0.07, dur: 0.12, type: 'sine', gain: 0.4 },
    ],
  },
  'mic-unmute': {
    master: 0.2,
    tones: [
      { freq: 349.23, at: 0, dur: 0.08, type: 'sine', gain: 0.4 },
      { freq: 523.25, at: 0.07, dur: 0.14, type: 'sine', gain: 0.42 },
    ],
  },
  'camera-off': {
    master: 0.18,
    tones: [
      { freq: 440, at: 0, dur: 0.05, type: 'triangle', gain: 0.36 },
      { freq: 293.66, at: 0.05, dur: 0.11, type: 'triangle', gain: 0.37 },
    ],
  },
  'camera-on': {
    master: 0.18,
    tones: [
      { freq: 329.63, at: 0, dur: 0.05, type: 'triangle', gain: 0.36 },
      { freq: 493.88, at: 0.05, dur: 0.13, type: 'triangle', gain: 0.38 },
    ],
  },
  'screen-share-start': {
    master: 0.22,
    tones: [
      { freq: 587.33, at: 0, dur: 0.1, type: 'sine', gain: 0.4 },
      { freq: 783.99, at: 0.08, dur: 0.1, type: 'sine', gain: 0.42 },
      { freq: 1174.66, at: 0.16, dur: 0.22, type: 'sine', gain: 0.26 },
    ],
  },
  'screen-share-stop': {
    master: 0.2,
    tones: [
      { freq: 783.99, at: 0, dur: 0.1, type: 'sine', gain: 0.4 },
      { freq: 587.33, at: 0.08, dur: 0.12, type: 'sine', gain: 0.38 },
      { freq: 440, at: 0.16, dur: 0.18, type: 'sine', gain: 0.32 },
    ],
  },
  'noise-suppression-on': {
    master: 0.2,
    tones: [
      { freq: 523.25, at: 0, dur: 0.08, type: 'sine', gain: 0.34 },
      { freq: 659.25, at: 0.06, dur: 0.08, type: 'sine', gain: 0.34 },
      { freq: 783.99, at: 0.12, dur: 0.16, type: 'sine', gain: 0.38 },
      { freq: 1046.5, at: 0.12, dur: 0.18, type: 'triangle', gain: 0.12 },
    ],
  },
  'noise-suppression-off': {
    master: 0.18,
    tones: [
      { freq: 783.99, at: 0, dur: 0.08, type: 'sine', gain: 0.34 },
      { freq: 659.25, at: 0.06, dur: 0.08, type: 'sine', gain: 0.32 },
      { freq: 523.25, at: 0.12, dur: 0.14, type: 'sine', gain: 0.3 },
    ],
  },
  'ui-sounds-on': {
    master: 0.18,
    tones: [
      { freq: 659.25, at: 0, dur: 0.07, type: 'triangle', gain: 0.34 },
      { freq: 880, at: 0.06, dur: 0.14, type: 'sine', gain: 0.36 },
    ],
  },
  'ui-sounds-off': {
    master: 0.16,
    tones: [
      { freq: 880, at: 0, dur: 0.07, type: 'triangle', gain: 0.32 },
      { freq: 587.33, at: 0.06, dur: 0.12, type: 'sine', gain: 0.3 },
    ],
  },
  'audio-mute': {
    master: 0.16,
    tones: [
      { freq: 293.66, at: 0, dur: 0.06, type: 'triangle', gain: 0.34 },
      { freq: 220, at: 0.05, dur: 0.1, type: 'triangle', gain: 0.34 },
    ],
  },
  'audio-unmute': {
    master: 0.16,
    tones: [
      { freq: 293.66, at: 0, dur: 0.06, type: 'triangle', gain: 0.34 },
      { freq: 392, at: 0.05, dur: 0.11, type: 'triangle', gain: 0.36 },
    ],
  },
  'call-message': {
    master: 0.15,
    tones: [
      { freq: 987.77, at: 0, dur: 0.07, type: 'sine', gain: 0.35 },
      { freq: 1318.51, at: 0.08, dur: 0.16, type: 'sine', gain: 0.3 },
    ],
  },
  'message-notification': {
    master: 0.18,
    tones: [
      { freq: 783.99, at: 0, dur: 0.09, type: 'sine', gain: 0.34 },
      { freq: 987.77, at: 0.085, dur: 0.12, type: 'sine', gain: 0.36 },
      { freq: 1318.51, at: 0.17, dur: 0.22, type: 'sine', gain: 0.26 },
    ],
  },
}

function readEnabled(): boolean {
  if (typeof localStorage === 'undefined') return true
  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    return stored !== 'off' && stored !== 'false'
  } catch {
    return true
  }
}

function readNotificationEnabled(): boolean {
  if (typeof localStorage === 'undefined') return true
  try {
    const stored = localStorage.getItem(NOTIFICATION_STORAGE_KEY)
    return stored !== 'off' && stored !== 'false'
  } catch {
    return true
  }
}

export const uiSoundsEnabled = ref(readEnabled())
export const notificationSoundsEnabled = ref(readNotificationEnabled())
export const soundEffectNames = Object.keys(SOUNDS) as UiSoundName[]

export function setUiSoundsEnabled(enabled: boolean): void {
  uiSoundsEnabled.value = enabled
  if (typeof localStorage === 'undefined') return
  try {
    localStorage.setItem(STORAGE_KEY, enabled ? 'on' : 'off')
  } catch {
  }
}

export function toggleUiSounds(): boolean {
  setUiSoundsEnabled(!uiSoundsEnabled.value)
  return uiSoundsEnabled.value
}

export function setNotificationSoundsEnabled(enabled: boolean): void {
  notificationSoundsEnabled.value = enabled
  if (typeof localStorage === 'undefined') return
  try {
    localStorage.setItem(NOTIFICATION_STORAGE_KEY, enabled ? 'on' : 'off')
  } catch {
  }
}

export function toggleNotificationSounds(): boolean {
  setNotificationSoundsEnabled(!notificationSoundsEnabled.value)
  return notificationSoundsEnabled.value
}

let audioContext: AudioContext | null = null

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null
  const Ctor =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!Ctor) return null
  if (!audioContext) {
    try {
      audioContext = new Ctor()
    } catch {
      return null
    }
  }
  if (audioContext.state === 'suspended') {
    void audioContext.resume().catch(() => undefined)
  }
  return audioContext
}

export function unlockUiSounds(): void {
  getAudioContext()
}

if (typeof window !== 'undefined') {
  const unlockOnce = () => {
    unlockUiSounds()
    window.removeEventListener('pointerdown', unlockOnce)
    window.removeEventListener('keydown', unlockOnce)
  }
  window.addEventListener('pointerdown', unlockOnce, { passive: true })
  window.addEventListener('keydown', unlockOnce)
}

function synthesizeSound(name: UiSoundName): void {
  const definition = SOUNDS[name]
  if (!definition) return
  const context = getAudioContext()
  if (!context) return

  const now = context.currentTime
  const bus = context.createGain()
  bus.gain.setValueAtTime(definition.master, now)

  const filter = context.createBiquadFilter()
  filter.type = 'lowpass'
  filter.frequency.setValueAtTime(5200, now)
  filter.Q.setValueAtTime(0.4, now)
  filter.connect(bus)
  bus.connect(context.destination)

  let totalDuration = 0
  for (const tone of definition.tones) {
    const start = now + tone.at
    const end = start + tone.dur
    totalDuration = Math.max(totalDuration, tone.at + tone.dur)

    const oscillator = context.createOscillator()
    oscillator.type = tone.type ?? 'sine'
    oscillator.frequency.setValueAtTime(tone.freq, start)
    if (tone.to) {
      oscillator.frequency.exponentialRampToValueAtTime(Math.max(40, tone.to), end)
    }

    const envelope = context.createGain()
    const peak = tone.gain ?? 0.4
    envelope.gain.setValueAtTime(0.0001, start)
    envelope.gain.linearRampToValueAtTime(peak, start + Math.min(0.015, tone.dur * 0.25))
    envelope.gain.exponentialRampToValueAtTime(0.0001, end)

    oscillator.connect(envelope)
    envelope.connect(filter)
    oscillator.start(start)
    oscillator.stop(end + 0.03)
    oscillator.onended = () => {
      oscillator.disconnect()
      envelope.disconnect()
    }
  }

  if (typeof window !== 'undefined') {
    window.setTimeout(() => {
      try {
        filter.disconnect()
        bus.disconnect()
      } catch {
      }
    }, (totalDuration + 0.2) * 1000)
  }
}

export function playUiSound(name: UiSoundName): void {
  if (!uiSoundsEnabled.value) return
  synthesizeSound(name)
}

export function playNotificationSound(
  name: NotificationSoundName = 'message-notification',
  options: { status?: string | null } = {},
): void {
  if (options.status === 'DO_NOT_DISTURB') return
  if (!notificationSoundsEnabled.value) return
  synthesizeSound(name)
}
