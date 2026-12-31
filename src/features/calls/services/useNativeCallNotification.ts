import { onBeforeUnmount, watch, type Ref } from 'vue'
import { useCallStore } from '@/features/calls/state/useCallStore'
import { getAndroidNotificationsPlugin } from '@/features/notifications/services/platform-bridge'

export function useNativeCallNotification(options: {
  channelName: Ref<string>
  guildName: Ref<string>
}) {
  const call = useCallStore()
  const plugin = getAndroidNotificationsPlugin()

  if (!plugin) {
    return
  }

  let active = false
  let listenerHandle: { remove: () => Promise<void> } | null = null

  if (typeof plugin.addListener === 'function') {
    void Promise.resolve(
      plugin.addListener('callAction', (data) => {
        switch (data?.action) {
          case 'toggle_mic':
            call.toggleMic()
            break
          case 'toggle_cam':
            void call.toggleCam()
            break
          case 'enter_pip':
            void plugin.enterPictureInPicture?.()
            break
          case 'hangup':
            call.end()
            break
        }
      }),
    )
      .then((handle) => {
        listenerHandle = handle ?? null
      })
      .catch(() => undefined)
  }

  const stopWatch = watch(
    [() => call.isActive, () => call.micOn, () => call.camOn, options.channelName, options.guildName],
    ([isActive, micOn, camOn, channelName, guildName]) => {
      if (isActive) {
        const payload = {
          channelName: channelName || 'Chamada de voz',
          guildName: guildName || 'Hermes',
          micOn,
          camOn,
        }
        if (!active) {
          active = true
          void plugin.startCallForeground?.(payload)
        } else {
          void plugin.updateCallForeground?.(payload)
        }
      } else if (active) {
        active = false
        void plugin.stopCallForeground?.()
      }
    },
    { immediate: true },
  )

  onBeforeUnmount(() => {
    stopWatch()
    void listenerHandle?.remove()
    if (active) {
      active = false
      void plugin.stopCallForeground?.()
    }
  })
}
