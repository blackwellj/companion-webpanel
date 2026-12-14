import { describe, expect, it, vi } from 'vitest'
import { readVariable } from './variables'

describe('readVariable', () => {
  it('reads a module variable without a Companion button', async () => {
    const request = vi.fn(async () => new Response('0'))
    expect(await readVariable('localhost', 8000, 'obs', 'bitrate', request)).toEqual({ status: 'ok', value: '0' })
    expect(request).toHaveBeenCalledWith('http://localhost:8000/api/variable/obs/bitrate/value', expect.any(Object))
  })
  it('reads custom variables and encodes their names', async () => {
    const request = vi.fn(async () => new Response(''))
    expect(await readVariable('localhost', 8000, 'custom', 'cue name', request)).toEqual({ status: 'ok', value: '' })
    expect(request).toHaveBeenCalledWith('http://localhost:8000/api/custom-variable/cue%20name/value', expect.any(Object))
  })
  it('distinguishes missing variables and unavailable hosts', async () => {
    expect(await readVariable('localhost', 8000, 'obs', 'x', async () => new Response(null, { status: 404 }))).toEqual({ status: 'missing' })
    expect(await readVariable('localhost', 8000, 'obs', 'x', async () => new Response(null, { status: 403 }))).toEqual({ status: 'unavailable' })
    expect(await readVariable('localhost', 8000, 'obs', 'x', async () => { throw new Error('offline') })).toEqual({ status: 'unavailable' })
  })
})
