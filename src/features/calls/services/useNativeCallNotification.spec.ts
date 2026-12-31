import { computed, ref } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const toggleMicMock = vi.fn()
const toggleCamMock = vi.fn()
const endMock = vi.fn()

vi.mock('@/features/calls/state/useCallStore', () => ({
  useCallStore: () => ({
    isActive: false,
    micOn: true,
    camOn: false,
    toggleMic: toggleMicMock,
    toggleCam: toggleCamMock,
    end: endMock,
  }),
}))

import { useNativeCallNotification } from './useNativeCallNotification'

describe('useNativeCallNotification', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.stubGlobal('window', {})
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('lida com addListener síncrono do Capacitor Android sem quebrar o setup', async () => {
    let registeredCb: ((data: { action?: string }) => void) | undefined
    const removeMock = vi.fn(async () => undefined)
    const enterPipMock = vi.fn(async () => undefined)

    ;(window as { Capacitor?: unknown }).Capacitor = {
      getPlatform: () => 'android',
      Plugins: {
        HermesNotifications: {
          // Simula o native-bridge.js do Capacitor que retorna { remove } síncrono (não Promise).
          addListener: (_eventName: string, cb: (data: { action?: string }) => void) => {
            registeredCb = cb
            return { remove: removeMock }
          },
          enterPictureInPicture: enterPipMock,
          startCallForeground: vi.fn(async () => undefined),
          updateCallForeground: vi.fn(async () => undefined),
          stopCallForeground: vi.fn(async () => undefined),
        },
      },
    }

    expect(() =>
      useNativeCallNotification({
        channelName: computed(() => 'geral'),
        guildName: computed(() => 'Elysium'),
      }),
    ).not.toThrow()

    await Promise.resolve()
    expect(registeredCb).toBeTypeOf('function')
    const trigger = registeredCb!
    trigger({ action: 'toggle_mic' })
    trigger({ action: 'hangup' })
    trigger({ action: 'enter_pip' })

    expect(toggleMicMock).toHaveBeenCalledTimes(1)
    expect(endMock).toHaveBeenCalledTimes(1)
    expect(enterPipMock).toHaveBeenCalledTimes(1)
    void ref
  })
})
