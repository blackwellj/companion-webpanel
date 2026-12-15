import { isLoopbackHost } from './deviceView'

/** The current URL is usable as seen; LAN links are only synthesized for a plain
 * local UI. A TLS proxy can have a different port/certificate than the backend.
 */
export function deviceLinkOrigins(currentOrigin: string, info: { port?: number; addresses?: string[] }, dev: boolean): string[] {
  const current = new URL(currentOrigin)
  if (dev || current.protocol !== 'http:' || !isLoopbackHost(current.hostname)) return [currentOrigin]
  if (!Number.isInteger(info.port) || info.port! < 1 || info.port! > 65535 || !Array.isArray(info.addresses)) {
    return [currentOrigin]
  }
  const lan: string[] = []
  for (const address of info.addresses) {
    if (typeof address !== 'string' || !/^(?:\d{1,3}\.){3}\d{1,3}$/.test(address)) continue
    if (address.split('.').some((octet) => Number(octet) > 255 || String(Number(octet)) !== octet)) continue
    if (isLoopbackHost(address)) continue
    lan.push(new URL('http://' + address + ':' + info.port).origin)
  }
  return [...new Set([...lan, currentOrigin])]
}

/** Keep HTTP and WebSocket on the same public origin, including behind TLS. */
export function sidekickWebSocketUrl(origin: string): string {
  const url = new URL('/ws', origin)
  url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:'
  return url.toString()
}
