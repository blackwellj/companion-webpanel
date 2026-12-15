import { describe, expect, it } from 'vitest'
import { getNetworkAccess } from './networkAccess'

describe('Sidekick network access', () => {
  it('supports native local HTTP clients and same-origin browsers by default', () => {
    const access = getNetworkAccess({})
    expect(access.bindAddress).toBe('127.0.0.1')
    expect(access.addresses).toEqual([])
    expect(access.allowsRequest({ headers: { host: '127.0.0.1:8080' } })).toBe(true)
    expect(access.allowsRequest({ headers: { host: 'localhost:8080', origin: 'http://localhost:8080' } })).toBe(true)
    expect(access.allowsRequest({ headers: { host: '[::1]:8080', origin: 'http://[::1]:8080' } })).toBe(true)
    expect(access.allowsRequest({ headers: { host: 'localhost:80', origin: 'http://localhost' } })).toBe(true)
    expect(access.allowsRequest({ headers: { host: 'localhost:8080', origin: 'http://localhost:5173' } })).toBe(false)
    expect(access.allowsRequest({ headers: { host: 'localhost:8080', origin: 'null' } })).toBe(false)
    expect(access.allowsRequest({ headers: { host: 'sidekick.invalid:8080' } })).toBe(false)
  })

  it('supports only the exact configured external origin for a local TLS proxy', () => {
    const access = getNetworkAccess({ SIDEKICK_PUBLIC_ORIGIN: 'https://panel.example.com:8443' })
    expect(access.allowsRequest({ headers: { host: 'panel.example.com:8443', origin: 'https://panel.example.com:8443' } })).toBe(true)
    expect(access.allowsRequest({ headers: { host: 'panel.example.com:8443', origin: 'http://panel.example.com:8443' } })).toBe(false)
    expect(access.allowsRequest({ headers: { host: 'panel.example.com' } })).toBe(false)
    expect(access.addresses).toEqual([])
  })

  it('supports explicit LAN binding, with separate advertisement control for containers', () => {
    const access = getNetworkAccess({ SIDEKICK_BIND_ADDRESS: '0.0.0.0', SIDEKICK_ADVERTISE_LAN: '0' })
    expect(access.bindAddress).toBe('0.0.0.0')
    expect(access.addresses).toEqual([])
    expect(access.allowsRequest({ headers: { host: '192.168.1.30:8080', origin: 'http://192.168.1.30:8080' } })).toBe(true)
    expect(access.allowsRequest({ headers: { host: '192.168.1.30:8080', origin: 'http://192.168.1.30:8000' } })).toBe(false)
  })
})

describe('authenticated proxy role contract', () => {
  const key = 'sidekick-role-test-key-not-for-deploying'
  const access = getNetworkAccess({
    SIDEKICK_PROXY_KEY: key,
    SIDEKICK_PUBLIC_ORIGIN: 'https://panel.example.com',
  })

  it('accepts both fixed roles from the authenticated proxy, with default-port normalization', () => {
    for (const role of ['operator', 'editor'] as const) {
      const request = { headers: {
        host: 'panel.example.com:443',
        origin: 'https://panel.example.com',
        'x-sidekick-proxy-key': key,
        'x-sidekick-role': role,
      } }
      expect(access.role(request)).toBe(role)
      expect(access.allowsRequest(request)).toBe(true)
    }
    expect(access.addresses).toEqual([])
  })

  it('requires authenticated proxy context even for a direct loopback HTTP request', () => {
    const headers = { host: 'panel.example.com', 'x-sidekick-role': 'operator' }
    expect(access.role({ headers })).toBeNull()
    expect(access.role({ headers: { ...headers, 'x-sidekick-proxy-key': 'different-configured-test-key-value' } })).toBeNull()
    expect(access.role({ headers: { ...headers, 'x-sidekick-proxy-key': key, 'x-sidekick-role': 'viewer' } })).toBeNull()
    expect(access.role({ headers: { host: '127.0.0.1:8080' } })).toBeNull()
    expect(getNetworkAccess({}).role({ headers: { host: '127.0.0.1:8080' } })).toBe('editor')
  })

  it('rejects invalid role-mode configuration at startup', () => {
    expect(() => getNetworkAccess({ SIDEKICK_PROXY_KEY: '' })).toThrow(/visible ASCII/)
    expect(() => getNetworkAccess({ SIDEKICK_PROXY_KEY: key, SIDEKICK_PUBLIC_ORIGIN: 'http://panel.example.com' })).toThrow(/HTTPS/)
    expect(() => getNetworkAccess({
      SIDEKICK_PROXY_KEY: key, SIDEKICK_PUBLIC_ORIGIN: 'https://panel.example.com', SIDEKICK_BIND_ADDRESS: '0.0.0.0',
    })).toThrow(/loopback/)
  })
})
