const PALETTE_SIZE = 10

/** Cores sugeridas para o nome do usuário (visíveis em tema claro e escuro). */
export const NAME_COLOR_PRESETS = [
  '#ef4444',
  '#f97316',
  '#f59e0b',
  '#84cc16',
  '#10b981',
  '#14b8a6',
  '#0ea5e9',
  '#3b82f6',
  '#8b5cf6',
  '#ec4899',
] as const

const HEX_COLOR = /^#[0-9a-fA-F]{6}$/

export function isValidNameColor(value: string | null | undefined): value is string {
  return typeof value === 'string' && HEX_COLOR.test(value.trim())
}

/**
 * Cor do nome: usa a cor escolhida pelo usuário (#RRGGBB) e cai na cor
 * determinística por usuário (tokens --user-color-*) quando não há preferência.
 */
export function userColor(key: string | null | undefined, preferred?: string | null): string {
  if (isValidNameColor(preferred)) return preferred.trim()
  const value = (key ?? '').trim()
  if (!value) return 'var(--user-color-0)'
  let hash = 2166136261
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index)
    hash = Math.imul(hash, 16777619)
  }
  const slot = Math.abs(hash) % PALETTE_SIZE
  return `var(--user-color-${slot})`
}
