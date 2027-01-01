import { api } from '@/services/api'
import { tokenizeMessageLine } from '@/features/chat/utils/message-tokenizer'
import type { ApiResponse } from '@/shared/types/api'

export interface LinkPreview {
  url: string
  domain: string
  title: string | null
  description: string | null
  image: string | null
  siteName: string | null
  favicon: string | null
}

const MAX_CONCURRENT_REQUESTS = 4
const previewCache = new Map<string, LinkPreview | null>()
const inflightRequests = new Map<string, Promise<LinkPreview | null>>()
const queue: Array<() => void> = []
let activeRequests = 0

export function clearLinkPreviewCache(): void {
  previewCache.clear()
  inflightRequests.clear()
}

export function extractFirstUrl(content: string): string | null {
  if (!content) return null
  const lines = content.split('\n')
  for (const line of lines) {
    const tokens = tokenizeMessageLine(line)
    for (const token of tokens) {
      if (token.type === 'link') return token.href
    }
  }
  return null
}

function runWithLimit<T>(fn: () => Promise<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const execute = () => {
      activeRequests += 1
      fn()
        .then(resolve, reject)
        .finally(() => {
          activeRequests -= 1
          const next = queue.shift()
          if (next) next()
        })
    }

    if (activeRequests < MAX_CONCURRENT_REQUESTS) {
      execute()
    } else {
      queue.push(execute)
    }
  })
}

export async function fetchLinkPreview(url: string): Promise<LinkPreview | null> {
  const key = url.trim()
  if (!key) return null

  if (previewCache.has(key)) {
    return previewCache.get(key) ?? null
  }

  const inflight = inflightRequests.get(key)
  if (inflight) return inflight

  const request = runWithLimit(async () => {
    try {
      const { data } = await api.get<ApiResponse<LinkPreview>>('/links/preview', {
        params: { url: key },
      })
      const preview = data?.success && data.body ? data.body : null
      previewCache.set(key, preview)
      return preview
    } catch {
      previewCache.set(key, null)
      return null
    } finally {
      inflightRequests.delete(key)
    }
  })

  inflightRequests.set(key, request)
  return request
}
