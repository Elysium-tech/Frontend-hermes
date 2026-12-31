self.addEventListener('install', (event) => {
  event.waitUntil(self.skipWaiting())
})

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim())
})

self.addEventListener('push', (event) => {
  if (!event.data) return

  let payload
  try {
    payload = event.data.json()
  } catch {
    payload = {
      authorDisplayName: 'Hermes',
      content: event.data.text(),
      url: '/servers',
    }
  }

  const author = payload.authorDisplayName || 'Nova mensagem'
  const channelLabel = payload.channelName ? ` em #${payload.channelName}` : ''
  const title = `${author}${channelLabel}`
  const body =
    payload.kind === 'AUDIO'
      ? 'Enviou uma mensagem de áudio'
      : payload.content || 'Nova mensagem'

  const options = {
    body,
    icon: payload.authorAvatarUrl || '/icon-192.png',
    badge: '/icon-192.png',
    tag: payload.channelId ? `channel:${payload.channelId}` : 'hermes-message',
    renotify: true,
    data: {
      url: payload.url || '/servers',
    },
  }

  event.waitUntil(self.registration.showNotification(title, options))
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const targetUrl = event.notification.data?.url || '/servers'

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if ('focus' in client) {
          client.postMessage({ type: 'hermes:navigate', url: targetUrl })
          return client.focus()
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl)
      }
      return undefined
    }),
  )
})
