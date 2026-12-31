import { api } from '@/services/api'
import type { ApiResponse } from '@/shared/types/api'

export interface VapidPublicKeyData {
  enabled: boolean
  publicKey: string | null
}

export interface RegisterPushSubscriptionInput {
  provider?: 'WEB_PUSH' | 'FCM'
  endpoint: string
  keys?: {
    p256dh: string
    auth: string
  }
  platform?: string
}

export async function fetchVapidPublicKey(): Promise<VapidPublicKeyData> {
  const res = await api.get<ApiResponse<VapidPublicKeyData>>('/notifications/vapid-public-key')
  if (!res.data?.success || !res.data.body) {
    return { enabled: false, publicKey: null }
  }
  return res.data.body
}

export async function registerPushSubscription(
  input: RegisterPushSubscriptionInput,
): Promise<boolean> {
  const res = await api.post<ApiResponse<unknown>>('/notifications/subscriptions', input)
  return Boolean(res.data?.success)
}

export async function unregisterPushSubscription(endpoint: string): Promise<boolean> {
  const res = await api.delete<ApiResponse<unknown>>('/notifications/subscriptions', {
    data: { endpoint },
  })
  return Boolean(res.data?.success)
}
