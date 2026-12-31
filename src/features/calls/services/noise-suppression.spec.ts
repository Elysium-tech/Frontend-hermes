import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  loadRnnoise: vi.fn(),
  workletInstances: [] as Array<{
    connect: ReturnType<typeof vi.fn>
    disconnect: ReturnType<typeof vi.fn>
    destroy: ReturnType<typeof vi.fn>
    context: unknown
    options: unknown
  }>,
  gateInstances: [] as Array<{
    connect: ReturnType<typeof vi.fn>
    disconnect: ReturnType<typeof vi.fn>
    context: unknown
    options: unknown
  }>,
}))

vi.mock('@sapphi-red/web-noise-suppressor', () => {
  class RnnoiseWorkletNode {
    connect = vi.fn()
    disconnect = vi.fn()
    destroy = vi.fn()
    context: unknown
    options: unknown

    constructor(context: unknown, options: unknown) {
      this.context = context
      this.options = options
      mocks.workletInstances.push(this)
    }
  }
  class NoiseGateWorkletNode {
    connect = vi.fn()
    disconnect = vi.fn()
    context: unknown
    options: unknown

    constructor(context: unknown, options: unknown) {
      this.context = context
      this.options = options
      mocks.gateInstances.push(this)
    }
  }
  return { loadRnnoise: mocks.loadRnnoise, RnnoiseWorkletNode, NoiseGateWorkletNode }
})

import {
  createNoiseSuppressionGraph,
  HIGH_PASS_FREQUENCY_HZ,
  isNoiseSuppressionSupported,
  NOISE_GATE_OPTIONS,
  NOISE_SUPPRESSION_PRESETS,
} from './noise-suppression'

class FakeTrack {
  id: string
  kind: 'audio' | 'video'
  enabled = true
  stopped = false

  constructor(kind: 'audio' | 'video', id: string) {
    this.kind = kind
    this.id = id
  }

  stop() {
    this.stopped = true
  }
}

class FakeMediaStream {
  private tracks: FakeTrack[]

  constructor(tracks: FakeTrack[] = []) {
    this.tracks = tracks
  }

  getTracks() {
    return [...this.tracks]
  }

  getAudioTracks() {
    return this.tracks.filter((track) => track.kind === 'audio')
  }

  getVideoTracks() {
    return this.tracks.filter((track) => track.kind === 'video')
  }
}

function createFakeContext() {
  const source = { connect: vi.fn(), disconnect: vi.fn() }
  const highPass = { connect: vi.fn(), disconnect: vi.fn(), type: '', frequency: { value: 0 }, Q: { value: 0 } }
  const processedTrack = new FakeTrack('audio', 'processed')
  const destination = {
    stream: new FakeMediaStream([processedTrack]),
    disconnect: vi.fn(),
  }
  const context = {
    state: 'running',
    audioWorklet: { addModule: vi.fn().mockResolvedValue(undefined) },
    resume: vi.fn().mockResolvedValue(undefined),
    close: vi.fn().mockResolvedValue(undefined),
    createMediaStreamSource: vi.fn(() => source),
    createMediaStreamDestination: vi.fn(() => destination),
    createBiquadFilter: vi.fn(() => highPass),
  }
  return { context, source, highPass, destination, processedTrack }
}

describe('noise-suppression', () => {
  let currentContext: ReturnType<typeof createFakeContext>

  beforeEach(() => {
    mocks.loadRnnoise.mockReset().mockResolvedValue(new ArrayBuffer(8))
    mocks.workletInstances.length = 0
    mocks.gateInstances.length = 0
    currentContext = createFakeContext()

    const FakeAudioContext = vi.fn(function FakeAudioContext() {
      return currentContext.context
    })
    Object.assign(FakeAudioContext.prototype, { audioWorklet: {} })

    vi.stubGlobal('window', { AudioContext: FakeAudioContext })
    vi.stubGlobal('AudioWorkletNode', class FakeAudioWorkletNode {})
    vi.stubGlobal('MediaStream', FakeMediaStream)
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('reports unsupported when AudioWorklet is unavailable', async () => {
    vi.stubGlobal('window', {})
    vi.stubGlobal('AudioWorkletNode', undefined)
    expect(isNoiseSuppressionSupported()).toBe(false)

    const raw = new FakeMediaStream([new FakeTrack('audio', 'raw')]) as unknown as MediaStream
    await expect(createNoiseSuppressionGraph(raw)).resolves.toBeNull()
  })

  it('builds the RNNoise audio graph and keeps video tracks', async () => {
    const rawAudio = new FakeTrack('audio', 'raw')
    const rawVideo = new FakeTrack('video', 'cam')
    const raw = new FakeMediaStream([rawAudio, rawVideo]) as unknown as MediaStream

    const graph = await createNoiseSuppressionGraph(raw)
    expect(graph).not.toBeNull()
    expect(graph!.processedTrack).toBe(currentContext.processedTrack as unknown as MediaStreamTrack)
    expect(graph!.stream.getAudioTracks()).toHaveLength(1)
    expect(graph!.stream.getVideoTracks()).toHaveLength(1)
    expect(mocks.loadRnnoise).toHaveBeenCalledTimes(1)
    expect(currentContext.context.audioWorklet.addModule).toHaveBeenCalledTimes(2)
    expect(currentContext.context.createBiquadFilter).toHaveBeenCalledTimes(1)
    expect(currentContext.highPass.type).toBe('highpass')
    expect(currentContext.highPass.frequency.value).toBe(HIGH_PASS_FREQUENCY_HZ)
    expect(currentContext.source.connect).toHaveBeenCalledWith(currentContext.highPass)
    expect(currentContext.highPass.connect).toHaveBeenCalledWith(mocks.workletInstances[0])
    expect(mocks.workletInstances[0].connect).toHaveBeenCalledWith(mocks.gateInstances[0])
    expect(mocks.gateInstances[0].connect).toHaveBeenCalledWith(currentContext.destination)
    expect(mocks.workletInstances[0].options).toMatchObject({ maxChannels: 1 })
    expect(mocks.gateInstances[0].options).toEqual(NOISE_GATE_OPTIONS)
    expect(graph!.processedTrack.enabled).toBe(true)

    graph!.destroy()
    expect(mocks.workletInstances[0].destroy).toHaveBeenCalledTimes(1)
    expect(mocks.gateInstances[0].disconnect).toHaveBeenCalledTimes(1)
    expect(currentContext.processedTrack.stopped).toBe(true)
    expect(currentContext.context.close).toHaveBeenCalledTimes(1)
    // A track original do microfone não é parada pelo grafo.
    expect(rawAudio.stopped).toBe(false)
  })

  it('applies custom preset options to the filter and noise gate', async () => {
    const strong = NOISE_SUPPRESSION_PRESETS.strong
    const raw = new FakeMediaStream([
      new FakeTrack('audio', 'raw'),
    ]) as unknown as MediaStream

    const graph = await createNoiseSuppressionGraph(raw, strong)
    expect(graph).not.toBeNull()
    expect(currentContext.highPass.frequency.value).toBe(strong.highPassHz)
    expect(mocks.gateInstances[0].options).toEqual({
      maxChannels: 1,
      openThreshold: strong.openThreshold,
      closeThreshold: strong.closeThreshold,
      holdMs: strong.holdMs,
    })
  })

  it('returns null and closes the context when WASM loading fails', async () => {
    mocks.loadRnnoise.mockRejectedValueOnce(new Error('wasm fetch failed'))
    const raw = new FakeMediaStream([
      new FakeTrack('audio', 'raw'),
    ]) as unknown as MediaStream

    await expect(createNoiseSuppressionGraph(raw)).resolves.toBeNull()
    expect(currentContext.context.close).toHaveBeenCalledTimes(1)
  })

  it('returns null when there is no audio track', async () => {
    const raw = new FakeMediaStream([
      new FakeTrack('video', 'cam'),
    ]) as unknown as MediaStream
    await expect(createNoiseSuppressionGraph(raw)).resolves.toBeNull()
    expect(mocks.loadRnnoise).not.toHaveBeenCalled()
  })
})
