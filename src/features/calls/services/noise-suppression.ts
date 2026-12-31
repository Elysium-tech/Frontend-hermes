// Redução de ruído local (RNNoise via AudioWorklet/WASM).
// Todo o processamento acontece no navegador; nenhum áudio sai do dispositivo.
// Assets WASM/Worklet são resolvidos pelo Vite (`?url`) e copiados no build.

import { loadRnnoise, RnnoiseWorkletNode } from '@sapphi-red/web-noise-suppressor'
import rnnoiseWorkletUrl from '@sapphi-red/web-noise-suppressor/rnnoiseWorklet.js?url'
import rnnoiseWasmUrl from '@sapphi-red/web-noise-suppressor/rnnoise.wasm?url'
import rnnoiseSimdWasmUrl from '@sapphi-red/web-noise-suppressor/rnnoise_simd.wasm?url'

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
 * Cria o grafo Web Audio: microfone -> RNNoiseWorkletNode -> MediaStreamDestination.
 * Retorna null (fallback para o microfone original) se algo não estiver disponível
 * ou falhar — nunca impede o usuário de entrar na chamada.
 */
export async function createNoiseSuppressionGraph(
  rawStream: MediaStream,
): Promise<NoiseSuppressionGraph | null> {
  const rawTrack = rawStream.getAudioTracks()[0]
  if (!rawTrack || !isNoiseSuppressionSupported()) return null

  let context: AudioContext | null = null
  let source: MediaStreamAudioSourceNode | null = null
  let node: RnnoiseWorkletNode | null = null
  let destination: MediaStreamAudioDestinationNode | null = null

  const cleanup = () => {
    try {
      source?.disconnect()
      node?.disconnect()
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
    ])

    source = context.createMediaStreamSource(new MediaStream([rawTrack]))
    node = new RnnoiseWorkletNode(context, { maxChannels: 1, wasmBinary })
    destination = context.createMediaStreamDestination()

    source.connect(node)
    node.connect(destination)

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
        try {
          source?.disconnect()
          node?.disconnect()
          destination?.disconnect()
        } catch {
          // Ignora desconexões repetidas.
        }
        try {
          node?.destroy()
        } catch {
          // Worklet já encerrado.
        }
        processedTrack.stop()
        void activeContext.close().catch(() => undefined)
      },
    }
  } catch {
    cleanup()
    return null
  }
}
