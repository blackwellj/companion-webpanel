import { createHash, timingSafeEqual } from 'node:crypto'
import { isIP } from 'node:net'
import type { IncomingMessage } from 'node:http'
import { getLanAddresses } from './netInfo'

function isLoopbackHost(hostname: string): boolean {
  return hostname === 'localhost' || hostname === '[::1]' || /^127(?:\.\d{1,3}){3}$/.test(hostname)
}

function parseOrigin(value: string | undefined): URL | null {
  if (!value || value === 'null' || value.includes(',')) return null
  try {
    const url = new URL(value)
    return (url.protocol === 'http:' || url.protocol === 'https:') &&
      !url.username && !url.password && url.pathname === '/' && !url.search && !url.hash
      ? url : null
  } catch { return null }
}

export type SidekickRole = 'operator' | 'editor'
type RequestHeaders = Pick<IncomingMessage, 'headers'>

function matchesAuthority(url: URL, authority: string): boolean {
  const defaultPort = url.protocol === 'https:' ? '443' : '80'
  return url.host === authority || (!url.port && url.hostname + ':' + defaultPort === authority)
}

function digestKey(key: string): Buffer {
  return createHash('sha256').update(key, 'utf8').digest()
}

/** Native installs are loopback-only unless the operator explicitly opts in.
 * The LAN mode assumes an isolated/trusted network; it is NOT authentication.
 * A proxy must enforce authentication itself and preserve the browser Host.
 */
export function getNetworkAccess(env: NodeJS.ProcessEnv = process.env) {
  const bindAddress = env.SIDEKICK_BIND_ADDRESS?.trim() || '127.0.0.1'
  const localOnly = isLoopbackHost(bindAddress === '::1' ? '[::1]' : bindAddress.toLowerCase())
  const publicOrigin = parseOrigin(env.SIDEKICK_PUBLIC_ORIGIN)
  const proxyKey = env.SIDEKICK_PROXY_KEY
  let expectedKey: Buffer | undefined
  if (proxyKey !== undefined) {
    if (!/^[!-~]{32,256}$/.test(proxyKey) || proxyKey.includes(',')) {
      throw new Error('SIDEKICK_PROXY_KEY must be 32–256 visible ASCII characters without commas.')
    }
    if (publicOrigin?.protocol !== 'https:') {
      throw new Error('SIDEKICK_PROXY_KEY requires an HTTPS SIDEKICK_PUBLIC_ORIGIN.')
    }
    if (!(bindAddress === '::1' || (isIP(bindAddress) === 4 && bindAddress.startsWith('127.')))) {
      throw new Error('Sidekick proxy role mode requires binding to a literal loopback address, such as 127.0.0.1.')
    }
    expectedKey = digestKey(proxyKey)
  }
  const addresses = localOnly || env.SIDEKICK_ADVERTISE_LAN === '0'
    ? []
    : getLanAddresses().filter((address) => bindAddress === '0.0.0.0' || bindAddress === '::' || bindAddress === address)

  function role(req: RequestHeaders): SidekickRole | null {
    const { host, origin } = req.headers
    // Require an authority rather than letting the URL parser treat this as a path.
    if (!host || !/^[a-z\d.\-\[\]:]+$/i.test(host)) return null
    const authority = host.toLowerCase()
    const parsedHost = parseOrigin('http://' + authority)
    if (!parsedHost) return null
    const proxyHost = publicOrigin && matchesAuthority(publicOrigin, authority)
    if (localOnly && !isLoopbackHost(parsedHost.hostname) && !proxyHost) return null
    if (origin !== undefined) {
      const browserOrigin = parseOrigin(origin)
      if (!browserOrigin || !matchesAuthority(browserOrigin, authority)) return null
      if (proxyHost && browserOrigin.origin !== publicOrigin.origin) return null
    }
    if (!expectedKey) return 'editor'
    if (!proxyHost) return null
    const assertedKey = req.headers['x-sidekick-proxy-key']
    const assertedRole = req.headers['x-sidekick-role']
    if (typeof assertedKey !== 'string' || !timingSafeEqual(digestKey(assertedKey), expectedKey)) return null
    return assertedRole === 'operator' || assertedRole === 'editor' ? assertedRole : null
  }

  function allowsRequest(req: RequestHeaders): boolean {
    return role(req) !== null
  }

  return { bindAddress, addresses, localOnly, allowsRequest, role }
}

export function getAdvertisedLanAddresses(): string[] {
  return getNetworkAccess().addresses
}
