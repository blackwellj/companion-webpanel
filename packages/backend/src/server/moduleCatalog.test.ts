import { describe, expect, it } from 'vitest'
import { normalizeDefinitions } from './moduleCatalog'

describe('module catalogue', () => {
  it('preserves connection and item identifiers while sorting display labels', () => {
    expect(normalizeDefinitions({ obs: { a: { label: 'Zulu' }, b: { name: 'b', description: 'Alpha' } } }).obs)
      .toEqual([{ id: 'b', label: 'Alpha', description: 'Alpha' }, { id: 'a', label: 'Zulu', description: undefined }])
  })
  it('supports empty definitions', () => {
    expect(normalizeDefinitions({})).toEqual({})
  })
})
