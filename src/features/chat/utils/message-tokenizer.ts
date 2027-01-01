export type MessageToken =
  | { type: 'text'; text: string }
  | { type: 'link'; text: string; href: string }
  | { type: 'mention'; text: string; username: string }

const COMBINED_PATTERN =
  /(?:https?:\/\/|www\.)[^\s<>"']+|(^|[^\p{L}\p{N}_])@([\p{L}\p{N}_]{2,30})(?![\p{L}\p{N}_])/gu

function trimTrailingUrlPunctuation(value: string): string {
  let result = value
  let changed = true
  while (changed && result.length > 0) {
    changed = false
    const last = result[result.length - 1]
    if ('.!?,;:'.includes(last)) {
      result = result.slice(0, -1)
      changed = true
      continue
    }
    const pairs: Record<string, string> = { ')': '(', ']': '[', '}': '{' }
    const opener = pairs[last]
    if (opener) {
      const opens = result.split(opener).length - 1
      const closes = result.split(last).length - 1
      if (closes > opens) {
        result = result.slice(0, -1)
        changed = true
      }
    }
  }
  return result
}

function safeHref(raw: string): string | null {
  const candidate = /^www\./i.test(raw) ? `https://${raw}` : raw
  try {
    const url = new URL(candidate)
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null
    return candidate
  } catch {
    return null
  }
}

export function tokenizeMessageLine(text: string): MessageToken[] {
  const tokens: MessageToken[] = []
  const pushText = (value: string) => {
    if (!value) return
    const last = tokens[tokens.length - 1]
    if (last?.type === 'text') last.text += value
    else tokens.push({ type: 'text', text: value })
  }

  let cursor = 0
  COMBINED_PATTERN.lastIndex = 0
  let match: RegExpExecArray | null
  while ((match = COMBINED_PATTERN.exec(text)) !== null) {
    const [full, prefix, username] = match
    if (username !== undefined) {
      const start = match.index
      const mentionStart = start + (prefix?.length ?? 0)
      if (mentionStart > cursor) pushText(text.slice(cursor, mentionStart))
      tokens.push({ type: 'mention', text: `@${username}`, username })
      cursor = mentionStart + full.length - (prefix?.length ?? 0)
      continue
    }

    const start = match.index
    const trimmed = trimTrailingUrlPunctuation(full)
    const href = safeHref(trimmed)
    if (!href) {
      const end = start + full.length
      if (end > cursor) pushText(text.slice(cursor, end))
      cursor = end
      continue
    }
    if (start > cursor) pushText(text.slice(cursor, start))
    tokens.push({ type: 'link', text: trimmed, href })
    const consumed = start + trimmed.length
    cursor = consumed
    // Reposiciona o regex para o caractere logo após a URL válida (pontuação final vira texto).
    COMBINED_PATTERN.lastIndex = consumed
  }
  if (cursor < text.length) pushText(text.slice(cursor))
  if (!tokens.length) tokens.push({ type: 'text', text })
  return tokens
}

export function tokenizeMessageContent(lines: string[]): MessageToken[][] {
  return lines.map((line) => tokenizeMessageLine(line))
}
