const DEFAULT_BARS = 52
const waveformCache = new Map<string, Promise<number[]>>()

function seededFallback(seed: string, bars: number): number[] {
  let hash = 2166136261
  for (let index = 0; index < seed.length; index += 1) {
    hash ^= seed.charCodeAt(index)
    hash = Math.imul(hash, 16777619)
  }
  const values: number[] = []
  for (let index = 0; index < bars; index += 1) {
    hash = (Math.imul(hash, 1664525) + 1013904223) >>> 0
    const random = hash / 0xffffffff
    const envelope = 0.55 + 0.45 * Math.sin(((index + 1) / (bars + 1)) * Math.PI)
    values.push(Math.max(0.16, Math.min(0.95, (0.28 + random * 0.72) * envelope)))
  }
  return values
}

function computePeaks(buffer: AudioBuffer, bars: number): number[] {
  const channel = buffer.getChannelData(0)
  if (!channel.length) return seededFallback('empty', bars)
  const blockSize = Math.max(1, Math.floor(channel.length / bars))
  const raw: number[] = []
  let max = 0
  for (let bar = 0; bar < bars; bar += 1) {
    const start = bar * blockSize
    const end = bar === bars - 1 ? channel.length : Math.min(channel.length, start + blockSize)
    const step = Math.max(1, Math.floor((end - start) / 220))
    let sumSquares = 0
    let count = 0
    let peak = 0
    for (let index = start; index < end; index += step) {
      const value = Math.abs(channel[index] ?? 0)
      sumSquares += value * value
      count += 1
      if (value > peak) peak = value
    }
    const rms = Math.sqrt(sumSquares / Math.max(1, count))
    const amplitude = Math.max(peak * 0.72, rms * 1.45)
    raw.push(amplitude)
    if (amplitude > max) max = amplitude
  }
  if (max <= 0.0001) return seededFallback('silence', bars)
  return raw.map((value) => {
    const normalized = Math.pow(value / max, 0.68)
    return Math.max(0.09, Math.min(1, normalized))
  })
}

async function decodeWaveform(url: string, bars: number): Promise<number[]> {
  try {
    const response = await fetch(url)
    if (!response.ok) throw new Error('Falha ao baixar áudio')
    const arrayBuffer = await response.arrayBuffer()
    const Ctor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Ctor) throw new Error('AudioContext indisponível')
    const context = new Ctor()
    try {
      const audioBuffer = await context.decodeAudioData(arrayBuffer.slice(0))
      return computePeaks(audioBuffer, bars)
    } finally {
      void context.close().catch(() => undefined)
    }
  } catch {
    return seededFallback(url, bars)
  }
}

export function fallbackWaveform(seed: string, bars = DEFAULT_BARS): number[] {
  return seededFallback(seed, bars)
}

export function loadAudioWaveform(url: string, bars = DEFAULT_BARS): Promise<number[]> {
  const key = `${bars}:${url}`
  const cached = waveformCache.get(key)
  if (cached) return cached
  const promise = decodeWaveform(url, bars)
  waveformCache.set(key, promise)
  return promise
}
