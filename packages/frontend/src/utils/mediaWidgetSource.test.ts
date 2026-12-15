import { describe, expect, it } from 'vitest'
import type { MediaElement } from '@cwp/shared'
import { mediaWidgetSource, PROV_EVENTS } from './mediaWidgetSource'

const origin = 'http://127.0.0.1:18092'
const event = 'https://prov.venue.fan/events/high-stakes-2'
const binding = { hostId: 'test', label: 'custom', name: 'commentators_event_url' }
const media: MediaElement = { id: 'comments', type: 'media', mediaKind: 'chat', source: 'embed', url: '',
  x: 0, y: 0, z: 0, w: 400, h: 350, text: 'Comments', externalEventVariable: binding }

describe('commentator page and link selection', () => {
  it('uses the shared event page for chat when no standalone embed is configured', () => {
    expect(mediaWidgetSource(media, null, event, origin)).toMatchObject({ src: event, openUrl: event, isVenuePage: true })
  })
  it('keeps a configured standalone embed and opens the original event separately', () => {
    const url = 'https://chat.example.net/live'
    expect(mediaWidgetSource({ ...media, url }, null, event, origin)).toMatchObject({ src: url, openUrl: event, isVenuePage: false })
  })
  it('shows the real organizer page link when no event is set and does not guess an embed', () => {
    expect(mediaWidgetSource(media, null, '', origin)).toMatchObject({ src: null, openUrl: PROV_EVENTS })
  })
  it('does not pass a ticket or login token through a shared event', () => {
    expect(mediaWidgetSource(media, null, event + '?token=private', origin)).toMatchObject({ src: null, openUrl: PROV_EVENTS })
  })
  it('opens the normal watch page rather than YouTube’s iframe-only live chat URL', () => {
    const url = 'https://youtu.be/dQw4w9WgXcQ'
    expect(mediaWidgetSource({ ...media, url, externalEventVariable: undefined }, null, null, origin))
      .toMatchObject({ src: expect.stringContaining('/live_chat?'), openUrl: url })
  })
  it('preserves the configured URL if the optional shared value goes blank', () => {
    const url = 'https://media.example.net/play.m3u8'
    expect(mediaWidgetSource({ ...media, mediaKind: 'video', source: 'direct', url }, '', null, origin).src).toBe(url)
  })
})
