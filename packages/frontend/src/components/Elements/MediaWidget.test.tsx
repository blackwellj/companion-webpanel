import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { MediaElement } from '@cwp/shared'
import { MediaWidget } from './MediaWidget'

vi.mock('../../utils/liveVariables', () => ({ useLiveVariable: () => null }))
const media: MediaElement = {
  id: 'test', type: 'media', text: 'Event', mediaKind: 'web', source: 'embed',
  url: 'https://example.org/event', showHeader: false, x: 0, y: 0, w: 400, h: 300, z: 0,
}

describe('media fallback', () => {
  it('keeps a browser fallback after iframe load even with the header hidden', () => {
    render(<MediaWidget mode="view" element={media} />)
    fireEvent.load(screen.getByTitle('Event'))
    expect(screen.queryByText(/refused to connect|may block embedding|Loading source/)).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Open in browser' })).toHaveAttribute('href', media.url)
  })

  it('does not show iframe guidance for direct video', () => {
    render(<MediaWidget mode="view" element={{ ...media, mediaKind: 'video', source: 'direct', url: 'https://example.org/video.mp4' }} />)
    expect(screen.queryByText(/may block embedding/)).not.toBeInTheDocument()
  })
})

it('keeps a real fallback when video reports an error', () => {
    const {container}=render(<MediaWidget mode="view" element={{ ...media, mediaKind:'video', source:'direct', url:'https://example.org/media.mp4' }} />)
    fireEvent.error(container.querySelector('video')!)
    expect(screen.getByText(/Could not load the source/)).toBeVisible()
    expect(screen.getByRole('link', { name: 'Open in browser' })).toBeVisible()
})

it('describes an unlinked event without directing operators to the editor', () => {
    render(<MediaWidget mode="view" element={{ ...media, url: '', mediaKind: 'chat' }} />)
    expect(screen.getByText('No event linked.')).toBeVisible()
    expect(screen.queryByText(/Properties/)).not.toBeInTheDocument()
})
