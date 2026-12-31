import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  LOCAL_AUDIO_CONSTRAINTS,
  MediaPermissionError,
  requestLocalMedia,
} from './call.api'

describe('call.api requestLocalMedia', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('enables native echo cancellation, noise suppression and auto gain', async () => {
    const stream = {} as MediaStream
    const getUserMedia = vi.fn().mockResolvedValue(stream)
    vi.stubGlobal('navigator', { mediaDevices: { getUserMedia } })

    await expect(requestLocalMedia({ audio: true, video: false })).resolves.toBe(stream)
    expect(getUserMedia).toHaveBeenCalledWith({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
      video: false,
    })
    expect(LOCAL_AUDIO_CONSTRAINTS).toEqual({
      echoCancellation: true,
      noiseSuppression: true,
      autoGainControl: true,
    })
  })

  it('falls back to plain audio when constraints are rejected', async () => {
    const stream = {} as MediaStream
    const getUserMedia = vi
      .fn()
      .mockRejectedValueOnce(new DOMException('constraints', 'OverconstrainedError'))
      .mockResolvedValueOnce(stream)
    vi.stubGlobal('navigator', { mediaDevices: { getUserMedia } })

    await expect(requestLocalMedia({ audio: true, video: false })).resolves.toBe(stream)
    expect(getUserMedia).toHaveBeenNthCalledWith(2, { audio: true, video: false })
  })

  it('throws MediaPermissionError when getUserMedia is unsupported', async () => {
    vi.stubGlobal('navigator', { mediaDevices: {} })
    await expect(requestLocalMedia({ audio: true, video: true })).rejects.toBeInstanceOf(
      MediaPermissionError,
    )
  })
})
