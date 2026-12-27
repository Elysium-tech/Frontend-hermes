// Detecção de voz (active speaker) no cliente via Web Audio API.
// Funciona para o microfone local e para o áudio recebido dos peers.

const RMS_THRESHOLD = 0.02
const HOLD_MS = 600
const POLL_MS = 120

interface DetectorEntry {
  source: MediaStreamAudioSourceNode
  analyser: AnalyserNode
  data: Float32Array<ArrayBuffer>
  trackId: string
  lastVoiceAt: number
}

function audioTrackOf(stream: MediaStream | null | undefined): MediaStreamTrack | null {
  return stream?.getAudioTracks()[0] ?? null
}

export class SpeakingDetector {
  private context: AudioContext | null = null
  private entries = new Map<string, DetectorEntry>()
  private timer: ReturnType<typeof setInterval> | null = null
  private listener: ((speaking: Record<string, boolean>) => void) | null = null
  private last: Record<string, boolean> = {}

  start(listener: (speaking: Record<string, boolean>) => void): void {
    this.listener = listener
    if (this.timer) return
    this.timer = setInterval(() => this.poll(), POLL_MS)
  }

  /** Cria/retoma o AudioContext durante o gesto do usuário (autoplay policy). */
  warmUp(): void {
    const context = this.ensureContext()
    if (context) void context.resume().catch(() => undefined)
  }

  /** Acompanha o áudio de um usuário; detach quando o stream some/troca de faixa. */
  sync(userId: string, stream: MediaStream | null | undefined): void {
    if (!userId) return
    const track = audioTrackOf(stream)
    if (!track) {
      this.detach(userId)
      return
    }
    const existing = this.entries.get(userId)
    if (existing && existing.trackId === track.id) return
    this.detach(userId)
    const context = this.ensureContext()
    if (!context) return
    try {
      const source = context.createMediaStreamSource(stream as MediaStream)
      const analyser = context.createAnalyser()
      analyser.fftSize = 512
      analyser.smoothingTimeConstant = 0.6
      source.connect(analyser)
      void context.resume().catch(() => undefined)
      this.entries.set(userId, {
        source,
        analyser,
        data: new Float32Array(analyser.fftSize),
        trackId: track.id,
        lastVoiceAt: 0,
      })
    } catch {
      // Stream inválido/contexto indisponível: ignora detecção.
    }
  }

  detach(userId: string): void {
    const entry = this.entries.get(userId)
    if (!entry) return
    try {
      entry.source.disconnect()
    } catch {
      // already disconnected
    }
    try {
      entry.analyser.disconnect()
    } catch {
      // already disconnected
    }
    this.entries.delete(userId)
  }

  /** Mantém apenas os usuários informados (remove quem saiu da call). */
  retain(userIds: Iterable<string>): void {
    const keep = new Set(userIds)
    for (const id of [...this.entries.keys()]) {
      if (!keep.has(id)) this.detach(id)
    }
  }

  stop(): void {
    if (this.timer) {
      clearInterval(this.timer)
      this.timer = null
    }
    for (const id of [...this.entries.keys()]) this.detach(id)
    this.last = {}
    this.listener?.({})
    this.listener = null
  }

  private ensureContext(): AudioContext | null {
    if (this.context) return this.context
    const Ctor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Ctor) return null
    try {
      this.context = new Ctor()
    } catch {
      return null
    }
    return this.context
  }

  private poll(): void {
    const now = performance.now()
    const result: Record<string, boolean> = {}
    for (const [id, entry] of this.entries) {
      entry.analyser.getFloatTimeDomainData(entry.data)
      let sum = 0
      for (let index = 0; index < entry.data.length; index += 1) {
        sum += entry.data[index] * entry.data[index]
      }
      const rms = Math.sqrt(sum / entry.data.length)
      if (rms >= RMS_THRESHOLD) entry.lastVoiceAt = now
      result[id] = entry.lastVoiceAt > 0 && now - entry.lastVoiceAt <= HOLD_MS
    }
    if (this.mapsEqual(this.last, result)) return
    this.last = result
    this.listener?.(result)
  }

  private mapsEqual(a: Record<string, boolean>, b: Record<string, boolean>): boolean {
    const aKeys = Object.keys(a)
    const bKeys = Object.keys(b)
    if (aKeys.length !== bKeys.length) return false
    for (const key of aKeys) {
      if (a[key] !== b[key]) return false
    }
    return true
  }
}
