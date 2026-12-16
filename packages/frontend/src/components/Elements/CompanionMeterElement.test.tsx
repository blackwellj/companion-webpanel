import { describe, expect, it } from 'vitest'
import { act, render, screen } from '@testing-library/react'
import { useAppStore } from '../../store/useAppStore'
import { CompanionMeterElement, parseMeterDb } from './CompanionMeterElement'

describe('standalone Companion meter text', () => {
  it('parses numeric feedback, labelled dBFS, and digital silence', () => {
    expect(parseMeterDb('-17.5')).toBe(-17.5)
    expect(parseMeterDb('Left: −28.25 dBFS')).toBe(-28.25)
    expect(parseMeterDb('−∞ dB')).toBe(-Infinity)
    expect(parseMeterDb('-Inf')).toBe(-Infinity)
  })

  it('does not mistake labels or ambiguous stereo reports for a level', () => {
    expect(parseMeterDb(undefined)).toBeUndefined()
    expect(parseMeterDb('Channel 4')).toBeUndefined()
    expect(parseMeterDb('Left -18 dB Right -21 dB')).toBeUndefined()
  })
})

it('renders an actual Companion delta, then hides it on disconnect', () => {
  const ref = { hostId: 'mixer', page: 1, row: 0, col: 0 }
  useAppStore.setState({ sessionStatus: { mixer: 'connected' }, buttons: {} })
  render(<CompanionMeterElement isContained={false} element={{
    id: 'test', type: 'meter', x: 10, y: 40, w: 20, h: 100, z: 0,
    source: { ref, field: 'text', parser: 'db' },
  }} />)
  expect(screen.getByRole('img', { name: 'Meter: no level data' })).toBeInTheDocument()
  act(() => useAppStore.getState().applyDelta({ t: 'delta', ...ref, text: 'VU: -18 dBFS' }))
  expect(screen.getByRole('meter')).toHaveAttribute('aria-valuenow', '-18')
  act(() => useAppStore.setState({ sessionStatus: { mixer: 'stale' } }))
  expect(screen.queryByRole('meter')).not.toBeInTheDocument()
  expect(screen.getByRole('img', { name: 'Meter: no level data' })).toBeInTheDocument()
})

it('exposes a visible reason for a wide meter receiving non-level content', () => {
  const ref = {hostId:'meter',page:1,row:0,col:0}
  useAppStore.setState({sessionStatus:{meter:'connected'},buttons:{}})
  act(() => useAppStore.getState().applyDelta({t:'delta',...ref,text:'BLUE'}))
  render(<CompanionMeterElement isContained={true} element={{id:'wide',type:'meter',x:0,y:0,w:90,h:100,z:0,source:{ref,field:'text',parser:'db'}}}/>)
  expect(screen.getByText('Source does not report a dB level')).toBeVisible()
})
