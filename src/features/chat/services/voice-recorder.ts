import { onBeforeUnmount, ref } from 'vue'
import { attachmentFromUpload, uploadAudio } from '@/features/chat/services/audio-media'
import type { AudioAttachment } from '@/shared/types/audio'

const MIME_CANDIDATES = [
  'audio/webm;codecs=opus',
  'audio/webm',
  'audio/ogg;codecs=opus',
  'audio/ogg',
  'audio/mp4',
]

export const RECORDING_LEVEL_BARS = 36
const LEVEL_POLL_MS = 70
const MIN_LEVEL = 0.06

function emptyLevels(): number[] {
  return new Array<number>(RECORDING_LEVEL_BARS).fill(MIN_LEVEL)
}

export function isVoiceRecordingSupported(): boolean {
  return (
    typeof navigator !== 'undefined' &&
    Boolean(navigator.mediaDevices?.getUserMedia) &&
    typeof MediaRecorder !== 'undefined'
  )
}

function preferredMimeType(): string | undefined {
  if (typeof MediaRecorder === 'undefined') return undefined
  return MIME_CANDIDATES.find((mime) => MediaRecorder.isTypeSupported(mime))
}

export function useVoiceRecorder() {
  const recording = ref(false)
  const paused = ref(false)
  const uploading = ref(false)
  const elapsedMs = ref(0)
  const levels = ref<number[]>(emptyLevels())
  const error = ref('')

  let recorder: MediaRecorder | null = null
  let mediaStream: MediaStream | null = null
  let chunks: Blob[] = []
  let elapsedBeforePause = 0
  let segmentStartedAt = 0
  let timer: ReturnType<typeof setInterval> | null = null

  let meterContext: AudioContext | null = null
  let meterSource: MediaStreamAudioSourceNode | null = null
  let meterAnalyser: AnalyserNode | null = null
  let meterSink: GainNode | null = null
  let levelTimer: ReturnType<typeof setInterval> | null = null
  let levelData: Uint8Array<ArrayBuffer> | null = null
  let lastLevel = MIN_LEVEL

  function clearTimer() {
    if (timer) {
      clearInterval(timer)
      timer = null
    }
  }

  function stopMeter() {
    if (levelTimer) {
      clearInterval(levelTimer)
      levelTimer = null
    }
    try {
      meterSource?.disconnect()
      meterAnalyser?.disconnect()
      meterSink?.disconnect()
    } catch {
    }
    meterSource = null
    meterAnalyser = null
    meterSink = null
    levelData = null
    const context = meterContext
    meterContext = null
    if (context) void context.close().catch(() => undefined)
  }

  function sampleLevel() {
    if (!meterAnalyser || !levelData) return
    meterAnalyser.getByteTimeDomainData(levelData)
    let sumSquares = 0
    for (let index = 0; index < levelData.length; index += 1) {
      const normalized = ((levelData[index] ?? 128) - 128) / 128
      sumSquares += normalized * normalized
    }
    const rms = Math.sqrt(sumSquares / levelData.length)
    const target = Math.max(MIN_LEVEL, Math.min(1, Math.pow(Math.min(1, rms * 5.5), 0.7)))
    lastLevel = lastLevel * 0.35 + target * 0.65
    levels.value = [...levels.value.slice(1), Number(lastLevel.toFixed(3))]
  }

  function startMeter() {
    stopMeter()
    if (!mediaStream) return
    const Ctor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Ctor) return
    try {
      meterContext = new Ctor()
      meterSource = meterContext.createMediaStreamSource(mediaStream)
      meterAnalyser = meterContext.createAnalyser()
      meterAnalyser.fftSize = 256
      meterAnalyser.smoothingTimeConstant = 0.55
      levelData = new Uint8Array(new ArrayBuffer(meterAnalyser.fftSize))
      meterSink = meterContext.createGain()
      meterSink.gain.value = 0
      meterSource.connect(meterAnalyser)
      meterAnalyser.connect(meterSink)
      meterSink.connect(meterContext.destination)
      void meterContext.resume().catch(() => undefined)
      levelTimer = setInterval(sampleLevel, LEVEL_POLL_MS)
    } catch {
      stopMeter()
    }
  }

  function stopTracks() {
    mediaStream?.getTracks().forEach((track) => track.stop())
    mediaStream = null
  }

  function reset() {
    clearTimer()
    stopMeter()
    stopTracks()
    if (recorder) {
      recorder.ondataavailable = null
      recorder.onerror = null
    }
    recorder = null
    chunks = []
    recording.value = false
    paused.value = false
    uploading.value = false
    elapsedMs.value = 0
    elapsedBeforePause = 0
    levels.value = emptyLevels()
    lastLevel = MIN_LEVEL
  }

  function syncElapsed() {
    if (!paused.value) {
      elapsedMs.value = elapsedBeforePause + (Date.now() - segmentStartedAt)
    }
  }

  async function start(): Promise<boolean> {
    if (recording.value || uploading.value) return false
    error.value = ''
    if (!isVoiceRecordingSupported()) {
      error.value = 'Gravação de áudio não é suportada neste navegador.'
      return false
    }
    try {
      mediaStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      })
      const mimeType = preferredMimeType()
      recorder = mimeType
        ? new MediaRecorder(mediaStream, { mimeType })
        : new MediaRecorder(mediaStream)
      chunks = []
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunks.push(event.data)
      }
      recorder.onerror = () => {
        error.value = 'Falha ao gravar o áudio. Tente novamente.'
      }
      recorder.start(250)
      recording.value = true
      paused.value = false
      elapsedBeforePause = 0
      segmentStartedAt = Date.now()
      elapsedMs.value = 0
      levels.value = emptyLevels()
      lastLevel = MIN_LEVEL
      startMeter()
      clearTimer()
      timer = setInterval(syncElapsed, 100)
      return true
    } catch (err) {
      const name = err instanceof DOMException ? err.name : ''
      error.value =
        name === 'NotAllowedError' || name === 'SecurityError'
          ? 'Permissão de microfone negada. Libere o acesso para gravar áudio.'
          : name === 'NotFoundError'
            ? 'Nenhum microfone encontrado neste dispositivo.'
            : 'Não foi possível acessar o microfone para gravar áudio.'
      reset()
      return false
    }
  }

  function togglePause() {
    if (!recording.value || !recorder) return
    if (paused.value) {
      try {
        recorder.resume()
      } catch {
      }
      paused.value = false
      segmentStartedAt = Date.now()
      startMeter()
      return
    }
    elapsedBeforePause += Date.now() - segmentStartedAt
    elapsedMs.value = elapsedBeforePause
    paused.value = true
    stopMeter()
    try {
      recorder.pause()
    } catch {
    }
  }

  function cancel() {
    error.value = ''
    if (recording.value && recorder && recorder.state !== 'inactive') {
      try {
        recorder.stop()
      } catch {
      }
    }
    reset()
  }

  async function stopAndUpload(): Promise<AudioAttachment | null> {
    if (!recording.value || uploading.value || !recorder) return null
    const activeRecorder = recorder
    syncElapsed()
    const durationMs = Math.max(1, Math.round(elapsedMs.value))
    recording.value = false
    paused.value = false
    clearTimer()
    stopMeter()
    uploading.value = true
    error.value = ''

    try {
      const blob = await new Promise<Blob>((resolve, reject) => {
        if (activeRecorder.state === 'inactive') {
          resolve(new Blob(chunks, { type: activeRecorder.mimeType || 'audio/webm' }))
          return
        }
        let settled = false
        const finish = () => {
          if (settled) return
          settled = true
          clearTimeout(fallback)
          resolve(new Blob(chunks, { type: activeRecorder.mimeType || 'audio/webm' }))
        }
        const fallback = setTimeout(finish, 1500)
        activeRecorder.addEventListener('stop', finish, { once: true })
        activeRecorder.addEventListener(
          'error',
          () => {
            if (settled) return
            settled = true
            clearTimeout(fallback)
            reject(new Error('Falha ao finalizar a gravação.'))
          },
          { once: true },
        )
        try {
          activeRecorder.stop()
        } catch (err) {
          reject(err)
        }
      })
      if (!blob.size) {
        throw new Error('Nenhum áudio foi capturado. Tente gravar novamente.')
      }
      const uploaded = await uploadAudio(blob)
      return attachmentFromUpload(uploaded, durationMs)
    } catch (err) {
      error.value =
        err instanceof Error ? err.message : 'Não foi possível enviar o áudio.'
      return null
    } finally {
      reset()
    }
  }

  onBeforeUnmount(() => {
    if (recording.value || uploadUIHasResources()) cancel()
  })

  function uploadUIHasResources() {
    return Boolean(mediaStream || recorder)
  }

  return {
    recording,
    paused,
    uploading,
    elapsedMs,
    levels,
    error,
    start,
    cancel,
    togglePause,
    stopAndUpload,
  }
}
