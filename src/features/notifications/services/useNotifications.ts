import { ref } from 'vue'
import type { Router } from 'vue-router'
import {
  onMessageNotification,
  type MessageNotificationPayload,
} from '@/features/chat/services/chat.socket'
import { useAuthStore } from '@/features/auth/state/useAuthStore'
import { useChatStore } from '@/features/chat/state/useChatStore'
import {
  fetchVapidPublicKey,
  registerPushSubscription,
  unregisterPushSubscription,
} from './notifications.api'
import {
  detectNotificationPlatform,
  getAndroidNotificationsPlugin,
  getDesktopBridge,
} from './platform-bridge'

const STORAGE_KEY = 'hermes:notifications:enabled'

const enabled = ref(loadStoredPreference())
const busy = ref(false)
const webPushActive = ref(false)

let initialized = false
let unbindSocket: (() => void) | null = null
let unbindDesktop: (() => void) | null = null

function loadStoredPreference(): boolean {
  if (typeof localStorage === 'undefined') return true
  const raw = localStorage.getItem(STORAGE_KEY)
  return raw === null ? true : raw === 'true'
}

function saveStoredPreference(value: boolean) {
  enabled.value = value
  if (typeof localStorage !== 'undefined') {
    localStorage.setItem(STORAGE_KEY, String(value))
  }
}

export function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4)
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/')
  const rawData = atob(base64)
  const outputArray = new Uint8Array(rawData.length)
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i)
  }
  return outputArray
}

export function shouldSuppressNotification(params: {
  enabled: boolean
  payload: Pick<MessageNotificationPayload, 'authorId' | 'channelId'>
  currentUserId?: string | null
  currentUserStatus?: string | null
  activeChannelId?: string | null
  isDocumentFocused: boolean
}): boolean {
  if (!params.enabled) return true
  if (params.currentUserStatus === 'DO_NOT_DISTURB') return true
  if (params.currentUserId && params.payload.authorId === params.currentUserId) return true
  if (
    params.isDocumentFocused &&
    params.activeChannelId &&
    params.payload.channelId === params.activeChannelId
  ) {
    return true
  }
  return false
}

export async function dispatchIncomingNotification(
  payload: MessageNotificationPayload,
  onNavigate?: (url: string) => void,
): Promise<void> {
  const platform = detectNotificationPlatform()

  if (platform === 'electron') {
    const desktop = getDesktopBridge()
    await desktop?.showNotification?.(payload)
    return
  }

  if (platform === 'android') {
    const androidPlugin = getAndroidNotificationsPlugin()
    await androidPlugin?.showMessageNotification?.(payload)
    return
  }

  // Fallback web quando o Web Push em segundo plano não está inscrito e a aba está sem foco.
  if (
    webPushActive.value ||
    typeof Notification === 'undefined' ||
    Notification.permission !== 'granted'
  ) {
    return
  }

  const title = payload.channelName
    ? `${payload.authorDisplayName} em #${payload.channelName}`
    : payload.authorDisplayName
  const body =
    payload.kind === 'AUDIO' ? 'Enviou uma mensagem de áudio' : payload.content

  const notification = new Notification(title, {
    body,
    icon: payload.authorAvatarUrl || '/icon-192.png',
    tag: `channel:${payload.channelId}`,
  })
  notification.onclick = () => {
    window.focus()
    onNavigate?.(payload.url)
    notification.close()
  }
}

async function subscribeWebPush(): Promise<boolean> {
  if (
    typeof window === 'undefined' ||
    !('serviceWorker' in navigator) ||
    !('PushManager' in window)
  ) {
    return false
  }

  const vapid = await fetchVapidPublicKey()
  if (!vapid.enabled || !vapid.publicKey) {
    return false
  }

  const registration = await navigator.serviceWorker.register('/sw.js')
  let subscription = await registration.pushManager.getSubscription()
  if (!subscription) {
    const appServerKey = urlBase64ToUint8Array(vapid.publicKey)
    subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: appServerKey.buffer as ArrayBuffer,
    })
  }

  const json = subscription.toJSON()
  if (!json.endpoint || !json.keys?.p256dh || !json.keys?.auth) {
    return false
  }

  const saved = await registerPushSubscription({
    provider: 'WEB_PUSH',
    endpoint: json.endpoint,
    keys: {
      p256dh: json.keys.p256dh,
      auth: json.keys.auth,
    },
    platform: 'web',
  })
  webPushActive.value = saved
  return saved
}

async function unsubscribeWebPush(): Promise<void> {
  webPushActive.value = false
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return
  const registration = await navigator.serviceWorker.getRegistration('/sw.js')
  const subscription = await registration?.pushManager.getSubscription()
  if (!subscription) return
  const endpoint = subscription.endpoint
  await subscription.unsubscribe().catch(() => undefined)
  await unregisterPushSubscription(endpoint).catch(() => undefined)
}

export function useNotifications() {
  async function enableNotifications(): Promise<boolean> {
    busy.value = true
    try {
      const platform = detectNotificationPlatform()

      if (platform === 'android') {
        const plugin = getAndroidNotificationsPlugin()
        const res = await plugin?.requestPermissions?.()
        const granted = res?.granted ?? true
        saveStoredPreference(granted)
        return granted
      }

      if (platform === 'electron') {
        saveStoredPreference(true)
        return true
      }

      if (typeof Notification === 'undefined') {
        saveStoredPreference(false)
        return false
      }

      const permission =
        Notification.permission === 'granted'
          ? 'granted'
          : await Notification.requestPermission()

      if (permission !== 'granted') {
        saveStoredPreference(false)
        return false
      }

      saveStoredPreference(true)
      await subscribeWebPush().catch(() => false)
      return true
    } finally {
      busy.value = false
    }
  }

  async function disableNotifications(): Promise<void> {
    busy.value = true
    try {
      saveStoredPreference(false)
      if (detectNotificationPlatform() === 'web') {
        await unsubscribeWebPush()
      }
    } finally {
      busy.value = false
    }
  }

  async function toggleNotifications(): Promise<void> {
    if (enabled.value) {
      await disableNotifications()
    } else {
      await enableNotifications()
    }
  }

  function initNotifications(router: Router): void {
    if (initialized) return
    initialized = true

    const navigate = (url?: string) => {
      if (!url) return
      void router.push(url)
    }

    const auth = useAuthStore()
    const chat = useChatStore()

    unbindSocket = onMessageNotification((payload) => {
      const isFocused =
        typeof document !== 'undefined' &&
        document.visibilityState === 'visible' &&
        document.hasFocus()

      if (
        shouldSuppressNotification({
          enabled: enabled.value,
          payload,
          currentUserId: auth.user?.id,
          currentUserStatus: auth.user?.status,
          activeChannelId: chat.activeChannelId,
          isDocumentFocused: isFocused,
        })
      ) {
        return
      }

      void dispatchIncomingNotification(payload, navigate)
    })

    const desktop = getDesktopBridge()
    if (desktop?.onNotificationClick) {
      unbindDesktop = desktop.onNotificationClick((url) => navigate(url))
    }

    const androidPlugin = getAndroidNotificationsPlugin()
    if (typeof androidPlugin?.addListener === 'function') {
      void Promise.resolve(
        androidPlugin.addListener('notificationClick', (data) => {
          navigate(data?.url)
        }),
      ).catch(() => undefined)
    }

    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('message', (event: MessageEvent) => {
        if (event.data?.type === 'hermes:navigate') {
          navigate(event.data.url)
        }
      })

      if (
        detectNotificationPlatform() === 'web' &&
        enabled.value &&
        typeof Notification !== 'undefined' &&
        Notification.permission === 'granted'
      ) {
        void subscribeWebPush().catch(() => false)
      }
    }
  }

  function cleanupNotifications(): void {
    unbindSocket?.()
    unbindSocket = null
    unbindDesktop?.()
    unbindDesktop = null
    initialized = false
  }

  return {
    enabled,
    busy,
    webPushActive,
    enableNotifications,
    disableNotifications,
    toggleNotifications,
    initNotifications,
    cleanupNotifications,
  }
}
