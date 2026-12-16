import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import type { CompanionButtonElement as Element } from '@cwp/shared'
import { CompanionButtonElement } from './CompanionButtonElement'

it('renders a named native cue in View and only sends paired keyboard events in View', () => {
  const sendPress = vi.fn()
  const element: Element = {
    type: 'companionButton',
    id: 'test', x: 0, y: 0, w: 100, h: 50, z: 0,
    ref: { hostId: 'test-host', page: 1, row: 0, col: 0 },
    render: { showText: true, showBitmap: false, showBgColor: true, borderRadius: 6, textAlign: 'center' },
  }
  const instance = render(<CompanionButtonElement mode="view" sendPress={sendPress} element={element} />)
  const cue = screen.getByRole('button', { name: 'Companion cue, page 1, row 1, column 1' })
  expect(cue.tagName).toBe('BUTTON')
  cue.focus()
  fireEvent.keyDown(cue, { key: 'Enter' })
  fireEvent.keyDown(cue, { key: 'Enter', repeat: true })
  fireEvent.keyUp(cue, { key: 'Enter' })
  expect(sendPress.mock.calls).toEqual([
    ['test-host', 1, 0, 0, true],
    ['test-host', 1, 0, 0, false]
  ])
  instance.rerender(<CompanionButtonElement mode="edit" sendPress={sendPress} element={element} />)
  expect(screen.queryByRole('button')).toBeNull()
})
