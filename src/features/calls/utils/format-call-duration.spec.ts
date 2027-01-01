import { describe, expect, it } from 'vitest'
import { formatCallDuration } from './format-call-duration'

describe('formatCallDuration', () => {
  it('formata MM:SS abaixo de 60 minutos e HH:MM:SS a partir de 60 minutos', () => {
    expect(formatCallDuration(-5000)).toBe('00:00')
    expect(formatCallDuration(0)).toBe('00:00')
    expect(formatCallDuration(59_000)).toBe('00:59')
    expect(formatCallDuration(60_000)).toBe('01:00')
    expect(formatCallDuration(3599_000)).toBe('59:59')
    expect(formatCallDuration(3600_000)).toBe('01:00:00')
    expect(formatCallDuration(3665_000)).toBe('01:01:05')
  })
})
