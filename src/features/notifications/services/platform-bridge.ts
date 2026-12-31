import type { MessageNotificationPayload } from '@/features/chat/services/chat.socket'

export type NotificationPlatform = 'electron' | 'android' | 'web'

export interface DesktopNotificationBridge {
  isElectron?: boolean
  platform?: string
  showNotification?: (payload: MessageNotificationPayload) => Promise<void> | void
  onNotificationClick?: (cb: (url: string) => void) => () => void
}

export interface CapacitorCallForegroundOptions {
  channelName: string
  guildName?: string
  micOn: boolean
  camOn: boolean
}

export interface HermesNotificationsPlugin {
  requestPermissions?: () => Promise<{ granted: boolean }>
  showMessageNotification?: (payload: MessageNotificationPayload) => Promise<void>
  startCallForeground?: (options: CapacitorCallForegroundOptions) => Promise<void>
  updateCallForeground?: (options: CapacitorCallForegroundOptions) => Promise<void>
  stopCallForeground?: () => Promise<void>
  enterPictureInPicture?: () => Promise<void>
  addListener?: (
    eventName: 'callAction' | 'notificationClick' | 'pipModeChanged',
    listenerFunc: (data: { action?: string; url?: string; inPip?: boolean }) => void,
  ) => Promise<{ remove: () => Promise<void> }> | { remove: () => Promise<void> }
}

interface CapacitorGlobal {
  getPlatform?: () => string
  Plugins?: {
    HermesNotifications?: HermesNotificationsPlugin
  }
}

export function getDesktopBridge(): DesktopNotificationBridge | null {
  if (typeof window === 'undefined') return null
  const bridge = (window as Window & { hermesDesktop?: DesktopNotificationBridge }).hermesDesktop
  return bridge?.isElectron ? bridge : null
}

export function getAndroidNotificationsPlugin(): HermesNotificationsPlugin | null {
  if (typeof window === 'undefined') return null
  const cap = (window as Window & { Capacitor?: CapacitorGlobal }).Capacitor
  const plugin = cap?.Plugins?.HermesNotifications
  if (!plugin) return null
  const platform = cap?.getPlatform?.()
  if (platform && platform !== 'android') return null
  return plugin
}

export function detectNotificationPlatform(): NotificationPlatform {
  if (getDesktopBridge()) return 'electron'
  if (getAndroidNotificationsPlugin()) return 'android'
  return 'web'
}
