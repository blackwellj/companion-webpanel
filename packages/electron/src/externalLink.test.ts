import { describe, expect, it } from 'vitest'
import { safeExternalLink } from './externalLink'

describe('native dashboard links', () => {
  it('opens normal browser links', () => {
    expect(safeExternalLink('https://prov.venue.fan/events/high-stakes-2')).toBe('https://prov.venue.fan/events/high-stakes-2')
    expect(safeExternalLink('http://127.0.0.1:18092/')).toBe('http://127.0.0.1:18092/')
  })
  it.each(['javascript:alert(1)', 'file:///C:/Windows/win.ini', 'ms-settings:privacy', 'mailto:test@example.com', 'https://user:pass@example.com', 'not a URL'])('rejects %s', url => {
    expect(safeExternalLink(url)).toBeNull()
  })
})
