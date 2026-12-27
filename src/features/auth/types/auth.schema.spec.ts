import { describe, expect, it } from 'vitest'
import { LoginSchema, RegisterSchema } from './auth.schema'

describe('auth.schema', () => {
  it('accepts valid registration input', () => {
    const result = RegisterSchema.safeParse({
      email: 'jonas@elysium.tech',
      username: 'jonas_dev',
      displayName: 'Jonas',
      password: 'strongpassword123',
    })
    expect(result.success).toBe(true)
  })

  it('rejects short password and invalid username', () => {
    const result = RegisterSchema.safeParse({
      email: 'invalid-email',
      username: 'ab',
      displayName: 'J',
      password: '123',
    })
    expect(result.success).toBe(false)
    if (!result.success) {
      const fields = result.error.issues.map((i) => i.path[0])
      expect(fields).toContain('email')
      expect(fields).toContain('username')
      expect(fields).toContain('displayName')
      expect(fields).toContain('password')
    }
  })

  it('requires email and non-empty password for login', () => {
    expect(LoginSchema.safeParse({ email: 'jonas@elysium.tech', password: 'secret' }).success).toBe(true)
    expect(LoginSchema.safeParse({ email: 'jonas@elysium.tech', password: '' }).success).toBe(false)
  })
})
