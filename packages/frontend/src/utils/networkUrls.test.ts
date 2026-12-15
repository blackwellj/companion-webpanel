import { describe, expect, it } from 'vitest'
import { deviceLinkOrigins, sidekickWebSocketUrl } from './networkUrls'

describe('Sidekick connection URLs', () => {
  it('uses a same-origin socket for both HTTP and HTTPS, retaining port and IPv6', () => {
    expect(sidekickWebSocketUrl('http://127.0.0.1:8080')).toBe('ws://127.0.0.1:8080/ws')
    expect(sidekickWebSocketUrl('https://panel.example.com:10443')).toBe('wss://panel.example.com:10443/ws')
    expect(sidekickWebSocketUrl('https://[::1]:10443')).toBe('wss://[::1]:10443/ws')
  })

  it('advertises only genuine enabled LAN addresses on the running backend port', () => {
    expect(deviceLinkOrigins('http://127.0.0.1:8081', { port: 8081, addresses: [] }, false))
      .toEqual(['http://127.0.0.1:8081'])
    expect(deviceLinkOrigins('http://127.0.0.1:8081', {
      port: 8081, addresses: ['192.168.1.20', '127.0.0.1', '999.1.1.1', '192.168.1.20'],
    }, false)).toEqual(['http://192.168.1.20:8081', 'http://127.0.0.1:8081'])
  })

  it('does not invent proxy or dev-server addresses from backend interfaces', () => {
    const info = { port: 8080, addresses: ['192.168.1.20'] }
    expect(deviceLinkOrigins('https://panel.example.com:10443', info, false)).toEqual(['https://panel.example.com:10443'])
    expect(deviceLinkOrigins('http://localhost:5173', info, true)).toEqual(['http://localhost:5173'])
  })
})
