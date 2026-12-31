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

import { isNativePip, useNativeCallNotification } from './useNativeCallNotification'

describe('useNativeCallNotification', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    isNativePip.value = false
    vi.stubGlobal('window', {})
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('lida com addListener síncrono do Capacitor Android sem quebrar o setup', async () => {
    const listeners: Record<string, (data: { action?: string; inPip?: boolean }) => void> = {}
    const removeMock = vi.fn(async () => undefined)
    const enterPipMock = vi.fn(async () => undefined)

    ;(window as { Capacitor?: unknown }).Capacitor = {
      getPlatform: () => 'android',
      Plugins: {
        HermesNotifications: {
          // Simula o native-bridge.js do Capacitor que retorna { remove } síncrono (não Promise).
          addListener: (
            eventName: string,
            cb: (data: { action?: string; inPip?: boolean }) => void,
          ) => {
            listeners[eventName] = cb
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
    expect(listeners.callAction).toBeTypeOf('function')
    expect(listeners.pipModeChanged).toBeTypeOf('function')

    listeners.callAction({ action: 'toggle_mic' })
    listeners.callAction({ action: 'hangup' })
    listeners.callAction({ action: 'enter_pip' })
    listeners.pipModeChanged({ inPip: true })
    expect(isNativePip.value).toBe(true)
    listeners.pipModeChanged({ inPip: false })
    expect(isNativePip.value).toBe(false)

    expect(toggleMicMock).toHaveBeenCalledTimes(1)
    expect(endMock).toHaveBeenCalledTimes(1)
    expect(enterPipMock).toHaveBeenCalledTimes(1)
    void ref
  })
})
