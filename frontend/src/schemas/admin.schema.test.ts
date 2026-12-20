import { describe, expect, it } from 'vitest'
import { adminPasswordSchema, adminUserDetailsSchema } from './admin.schema'

describe('adminUserDetailsSchema', () => {
  const valid = { name: 'Alex Reid', username: 'alex_reid', email: 'alex@example.com' }

  it('accepts a complete account edit', () => {
    expect(adminUserDetailsSchema.safeParse(valid).success).toBe(true)
  })

  it('accepts an empty username to clear it', () => {
    expect(adminUserDetailsSchema.safeParse({ ...valid, username: '' }).success).toBe(true)
  })

  it('rejects names that are too short and usernames with unsupported characters', () => {
    expect(adminUserDetailsSchema.safeParse({ ...valid, name: 'A' }).success).toBe(false)
    expect(adminUserDetailsSchema.safeParse({ ...valid, username: 'bad name' }).success).toBe(false)
  })
})

describe('adminPasswordSchema', () => {
  it('requires a policy-compliant password that matches its confirmation', () => {
    expect(adminPasswordSchema.safeParse({ password: 'NewSecurePassword1', confirmPassword: 'NewSecurePassword1' }).success).toBe(true)
    expect(adminPasswordSchema.safeParse({ password: 'short1A', confirmPassword: 'short1A' }).success).toBe(false)
    expect(adminPasswordSchema.safeParse({ password: 'NewSecurePassword1', confirmPassword: 'Other' }).success).toBe(false)
  })
})
