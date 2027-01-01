import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  dispatchIncomingNotification,
  shouldSuppressNotification,
} from './useNotifications'
import { detectNotificationPlatform } from './platform-bridge'
import type { MessageNotificationPayload } from '@/features/chat/services/chat.socket'

const samplePayload: MessageNotificationPayload = {
  messageId: 'm1',
  channelId: 'ch-1',
  guildId: 'g-1',
  channelName: 'geral',
  guildName: 'Elysium',
  guildIconUrl: null,
  authorId: 'u-other',
  authorDisplayName: 'Jonas',
  authorUsername: 'jonas',
  authorAvatarUrl: 'https://cdn.example/avatar.png',
  content: 'E aí!',
  kind: 'TEXT',
  url: '/servers/elysium/ch-1',
  createdAt: '2026-12-31T15:00:00.000Z',
}

describe('useNotifications', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.stubGlobal('window', {})
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('suprime notificação do próprio autor, em DND, desabilitada ou com canal ativo em foco', () => {
    expect(
      shouldSuppressNotification({
        enabled: false,
        payload: samplePayload,
        currentUserId: 'u-me',
        currentUserStatus: 'ONLINE',
        activeChannelId: 'ch-2',
        isDocumentFocused: false,
      }),
    ).toBe(true)

    expect(
      shouldSuppressNotification({
        enabled: true,
        payload: samplePayload,
        currentUserId: 'u-other',
        currentUserStatus: 'ONLINE',
        activeChannelId: 'ch-2',
        isDocumentFocused: false,
      }),
    ).toBe(true)

    expect(
      shouldSuppressNotification({
        enabled: true,
        payload: samplePayload,
        currentUserId: 'u-me',
        currentUserStatus: 'DO_NOT_DISTURB',
        activeChannelId: 'ch-2',
        isDocumentFocused: false,
      }),
    ).toBe(true)

    expect(
      shouldSuppressNotification({
        enabled: true,
        payload: samplePayload,
        currentUserId: 'u-me',
        currentUserStatus: 'ONLINE',
        activeChannelId: 'ch-1',
        isDocumentFocused: true,
      }),
    ).toBe(true)

    expect(
      shouldSuppressNotification({
        enabled: true,
        payload: samplePayload,
        currentUserId: 'u-me',
        currentUserStatus: 'ONLINE',
        activeChannelId: 'ch-1',
        isDocumentFocused: false,
      }),
    ).toBe(false)
  })

  it('detecta Electron e roteia notificação para bridge desktop', async () => {
    const showNotification = vi.fn()
    ;(window as { hermesDesktop?: unknown }).hermesDesktop = {
      isElectron: true,
      showNotification,
    }

    expect(detectNotificationPlatform()).toBe('electron')
    await dispatchIncomingNotification(samplePayload)
    expect(showNotification).toHaveBeenCalledWith(samplePayload)
  })

  it('detecta Capacitor Android e roteia notificação para plugin nativo', async () => {
    const showMessageNotification = vi.fn()
    ;(window as { Capacitor?: unknown }).Capacitor = {
      getPlatform: () => 'android',
      Plugins: {
        HermesNotifications: {
          showMessageNotification,
        },
      },
    }

    expect(detectNotificationPlatform()).toBe('android')
    await dispatchIncomingNotification(samplePayload)
    expect(showMessageNotification).toHaveBeenCalledWith(samplePayload)
  })
})
