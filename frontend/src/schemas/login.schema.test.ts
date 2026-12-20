import { describe, expect, it } from 'vitest'
import { loginSchema } from './login.schema'

describe('loginSchema', () => {
  it('accepts a username and password', () => {
    expect(loginSchema.safeParse({ username: 'demo', password: 'password', rememberMe: false }).success).toBe(true)
  })

  it('accepts an explicit remember me choice', () => {
    expect(
      loginSchema.safeParse({ username: 'demo', password: 'password', rememberMe: true }).success,
    ).toBe(true)
  })

  it('rejects a remember me value that is not a boolean', () => {
    expect(
      loginSchema.safeParse({ username: 'demo', password: 'password', rememberMe: 'yes' }).success,
    ).toBe(false)
  })

  it('requires both credentials', () => {
    const result = loginSchema.safeParse({ username: '', password: '' })

    expect(result.success).toBe(false)
  })
})
