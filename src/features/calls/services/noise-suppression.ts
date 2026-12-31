// Redução de ruído local (RNNoise via AudioWorklet/WASM).
// Cadeia: high-pass (remove rumble/grave) -> RNNoise -> noise gate (corta resíduo).
// Todo o processamento acontece no navegador; nenhum áudio sai do dispositivo.
// Assets WASM/Worklet são resolvidos pelo Vite (`?url`) e copiados no build.

import {
  loadRnnoise,
  NoiseGateWorkletNode,
  RnnoiseWorkletNode,
} from '@sapphi-red/web-noise-suppressor'
import rnnoiseWorkletUrl from '@sapphi-red/web-noise-suppressor/rnnoiseWorklet.js?url'
import noiseGateWorkletUrl from '@sapphi-red/web-noise-suppressor/noiseGateWorklet.js?url'
import rnnoiseWasmUrl from '@sapphi-red/web-noise-suppressor/rnnoise.wasm?url'
import rnnoiseSimdWasmUrl from '@sapphi-red/web-noise-suppressor/rnnoise_simd.wasm?url'

export type NoiseSuppressionPreset = 'light' | 'standard' | 'strong' | 'maximum'

export interface NoiseSuppressionOptions {
  highPassHz: number
  openThreshold: number
  closeThreshold: number
  holdMs: number
}

/**
 * Presets de intensidade configuráveis pelo usuário. O padrão mantém a cadeia
 * validada (high-pass 85 Hz + gate -46/-58 dB, hold 320 ms).
 */
export const NOISE_SUPPRESSION_PRESETS: Record<
  NoiseSuppressionPreset,
  NoiseSuppressionOptions
> = {
  light: {
    highPassHz: 65,
    openThreshold: -52,
    closeThreshold: -64,
    holdMs: 220,
  },
  standard: {
    highPassHz: 85,
    openThreshold: -46,
    closeThreshold: -58,
    holdMs: 320,
  },
  strong: {
    highPassHz: 110,
    openThreshold: -38,
    closeThreshold: -50,
    holdMs: 450,
  },
  maximum: {
    highPassHz: 130,
    openThreshold: -34,
    closeThreshold: -46,
    holdMs: 520,
  },
}

export const DEFAULT_NOISE_SUPPRESSION_PRESET: NoiseSuppressionPreset = 'standard'

/** Porta/portão padrão pós-RNNoise para eliminar o resíduo que ainda escapa em pausas. */
export const NOISE_GATE_OPTIONS = {
  openThreshold: NOISE_SUPPRESSION_PRESETS.standard.openThreshold,
  closeThreshold: NOISE_SUPPRESSION_PRESETS.standard.closeThreshold,
  holdMs: NOISE_SUPPRESSION_PRESETS.standard.holdMs,
  maxChannels: 1,
} as const

/** Remove rumble de baixa frequência (ventilador, mesa, grave) antes do RNNoise. */
export const HIGH_PASS_FREQUENCY_HZ = NOISE_SUPPRESSION_PRESETS.standard.highPassHz

export interface NoiseSuppressionGraph {
  /** Stream com a track de áudio processada (RNNoise) + tracks de vídeo originais. */
  readonly stream: MediaStream
  readonly processedTrack: MediaStreamTrack
  /** Encerra o AudioContext/worklet e para a track processada. Não para a track original. */
  destroy(): void
}

type AudioContextConstructor = typeof AudioContext

function getAudioContextConstructor(): AudioContextConstructor | null {
  if (typeof window === 'undefined') return null
  const globalWindow = window as typeof window & {
    webkitAudioContext?: AudioContextConstructor
  }
  return window.AudioContext ?? globalWindow.webkitAudioContext ?? null
}

/**
 * Verifica se o navegador tem AudioWorklet + WASM suficientes para o RNNoise.
 * Em navegadores sem suporte a feature usa o microfone original (fallback).
 */
export function isNoiseSuppressionSupported(): boolean {
  if (typeof AudioWorkletNode === 'undefined') return false
  if (typeof WebAssembly === 'undefined') return false
  const Ctor = getAudioContextConstructor()
  return Boolean(Ctor && 'audioWorklet' in Ctor.prototype)
}

function createAudioContext(): AudioContext {
  const Ctor = getAudioContextConstructor()
  if (!Ctor) throw new Error('AudioContext indisponível')
  // RNNoise assume 48 kHz; o navegador reamostra a entrada do microfone.
  try {
    return new Ctor({ sampleRate: 48_000, latencyHint: 'interactive' })
  } catch {
    return new Ctor()
  }
}

/**
 * Cria o grafo Web Audio:
 * microfone -> high-pass -> RNNoiseWorkletNode -> NoiseGateWorkletNode -> MediaStreamDestination.
 * Retorna null (fallback para o microfone original) se algo não estiver disponível
 * ou falhar — nunca impede o usuário de entrar na chamada.
 */
export async function createNoiseSuppressionGraph(
  rawStream: MediaStream,
  options: Partial<NoiseSuppressionOptions> = {},
): Promise<NoiseSuppressionGraph | null> {
  const rawTrack = rawStream.getAudioTracks()[0]
  if (!rawTrack || !isNoiseSuppressionSupported()) return null
  const config: NoiseSuppressionOptions = {
    ...NOISE_SUPPRESSION_PRESETS.standard,
    ...options,
  }

  let context: AudioContext | null = null
  let source: MediaStreamAudioSourceNode | null = null
  let highPass: BiquadFilterNode | null = null
  let node: RnnoiseWorkletNode | null = null
  let gate: NoiseGateWorkletNode | null = null
  let destination: MediaStreamAudioDestinationNode | null = null

  const disconnectAll = () => {
    try {
      source?.disconnect()
      highPass?.disconnect()
      node?.disconnect()
      gate?.disconnect()
      destination?.disconnect()
    } catch {
      // Grafo parcialmente construído: ignora erros de desconexão.
    }
    if (node) {
      try {
        node.destroy()
      } catch {
        // Worklet já pode ter sido encerrado.
      }
    }
  }

  const cleanup = () => {
    disconnectAll()
    if (context) {
      void context.close().catch(() => undefined)
    }
  }

  try {
    context = createAudioContext()
    if (context.state === 'suspended') {
      await context.resume().catch(() => undefined)
    }

    const [wasmBinary] = await Promise.all([
      loadRnnoise({ url: rnnoiseWasmUrl, simdUrl: rnnoiseSimdWasmUrl }),
      context.audioWorklet.addModule(rnnoiseWorkletUrl),
      context.audioWorklet.addModule(noiseGateWorkletUrl),
    ])

    source = context.createMediaStreamSource(new MediaStream([rawTrack]))
    highPass = context.createBiquadFilter()
    highPass.type = 'highpass'
    highPass.frequency.value = config.highPassHz
    highPass.Q.value = 0.7
    node = new RnnoiseWorkletNode(context, { maxChannels: 1, wasmBinary })
    gate = new NoiseGateWorkletNode(context, {
      maxChannels: 1,
      openThreshold: config.openThreshold,
      closeThreshold: config.closeThreshold,
      holdMs: config.holdMs,
    })
    destination = context.createMediaStreamDestination()

    source.connect(highPass)
    highPass.connect(node)
    node.connect(gate)
    gate.connect(destination)

    const processedTrack = destination.stream.getAudioTracks()[0]
    if (!processedTrack) {
      cleanup()
      return null
    }
    processedTrack.enabled = rawTrack.enabled

    const stream = new MediaStream([processedTrack, ...rawStream.getVideoTracks()])
    const activeContext = context

    return {
      stream,
      processedTrack,
      destroy() {
        disconnectAll()
        processedTrack.stop()
        void activeContext.close().catch(() => undefined)
      },
    }
  } catch {
    cleanup()
    return null
  }
}
