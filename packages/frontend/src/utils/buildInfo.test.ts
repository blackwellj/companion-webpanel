import { describe, expect, it } from 'vitest'
import { sidekickBuildLabel } from './buildInfo'

describe('build identity label', () => {
  it('identifies clean, modified, or unavailable revisions distinctly', () => {
    const version = '0.1.0-alpha.1'
    const revision = '0123456789abcdef0123456789abcdef01234567'
    expect(sidekickBuildLabel({ version, revision, dirty: false })).toContain(revision)
    expect(sidekickBuildLabel({ version, revision, dirty: true })).toContain('(local changes)')
    expect(sidekickBuildLabel({ version, revision: null, dirty: null })).toContain('revision unavailable')
  })
})
