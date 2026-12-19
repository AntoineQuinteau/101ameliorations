import { describe, expect, it } from 'vitest'
import { canAccessAdmin, canDeleteReport, canEditReport } from './reportPermissions'
import type { ReportStatus } from '../types/report'
import type { UserRole } from '../types/profile'

const NON_NEW_STATUSES: ReportStatus[] = [
  'transmitted',
  'acknowledged',
  'in_progress',
  'resolved',
  'rejected',
  'duplicate',
]

describe('canEditReport', () => {
  it('lets the author edit their own report while it is new, for every role', () => {
    const roles: UserRole[] = ['user', 'moderator', 'authority', 'admin']
    for (const role of roles) {
      expect(canEditReport(role, true, 'new')).toBe(true)
    }
  })

  it('stops a plain user from editing once the report leaves new', () => {
    for (const status of NON_NEW_STATUSES) {
      expect(canEditReport('user', true, status)).toBe(false)
    }
  })

  it('stops an authority from editing their own report once it leaves new', () => {
    for (const status of NON_NEW_STATUSES) {
      expect(canEditReport('authority', true, status)).toBe(false)
    }
  })

  it("never lets a non-author authority edit someone else's report, at any status", () => {
    expect(canEditReport('authority', false, 'new')).toBe(false)
    for (const status of NON_NEW_STATUSES) {
      expect(canEditReport('authority', false, status)).toBe(false)
    }
  })

  it("never lets a non-author plain user edit someone else's report, at any status", () => {
    expect(canEditReport('user', false, 'new')).toBe(false)
    for (const status of NON_NEW_STATUSES) {
      expect(canEditReport('user', false, status)).toBe(false)
    }
  })

  it("lets moderator or admin edit anyone's report at any status", () => {
    const staffRoles: UserRole[] = ['moderator', 'admin']
    for (const role of staffRoles) {
      expect(canEditReport(role, false, 'new')).toBe(true)
      for (const status of NON_NEW_STATUSES) {
        expect(canEditReport(role, false, status)).toBe(true)
      }
    }
  })

  it('is false for a signed-out or unresolved visitor', () => {
    expect(canEditReport(null, false, 'new')).toBe(false)
  })
})

describe('canDeleteReport', () => {
  it('lets the author delete their own report while new, for every role', () => {
    const roles: UserRole[] = ['user', 'moderator', 'authority', 'admin']
    for (const role of roles) {
      expect(canDeleteReport(role, true, 'new')).toBe(true)
    }
  })

  it("falls back to staff once the author's own report leaves new", () => {
    expect(canDeleteReport('user', true, 'acknowledged')).toBe(false)
    expect(canDeleteReport('authority', true, 'acknowledged')).toBe(false)
    expect(canDeleteReport('moderator', true, 'acknowledged')).toBe(true)
    expect(canDeleteReport('admin', true, 'acknowledged')).toBe(true)
  })

  it("lets moderator or admin delete anyone's report regardless of status", () => {
    expect(canDeleteReport('moderator', false, 'new')).toBe(true)
    expect(canDeleteReport('admin', false, 'resolved')).toBe(true)
  })

  it("never lets a plain user or authority delete someone else's report", () => {
    expect(canDeleteReport('user', false, 'new')).toBe(false)
    expect(canDeleteReport('authority', false, 'new')).toBe(false)
  })

  it('is false for a signed-out or unresolved visitor', () => {
    expect(canDeleteReport(null, false, 'new')).toBe(false)
  })
})

describe('canAccessAdmin', () => {
  it('is true for every role at or above moderator, authority included', () => {
    const roles: UserRole[] = ['moderator', 'authority', 'admin']
    for (const role of roles) {
      expect(canAccessAdmin(role)).toBe(true)
    }
  })

  it('is false for a plain user and for a signed-out or unresolved visitor', () => {
    expect(canAccessAdmin('user')).toBe(false)
    expect(canAccessAdmin(null)).toBe(false)
  })
})
