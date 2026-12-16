import { act, render, screen } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import type { Settings } from '@cwp/shared'
import { SidekickLinkBadge } from './SidekickLinkBadge'
import { useAppStore } from '../../store/useAppStore'
import { useSidekickLink } from '../../utils/linkStatus'

const original = useAppStore.getState()
afterEach(() => {
  useAppStore.setState({settings:original.settings,sessionStatus:original.sessionStatus})
  useSidekickLink.setState({status:'connecting'})
})

it('shows separately when the browser is connected but Companion is not', () => {
  const hosts = [{id:'desk',name:'Desk',host:'127.0.0.1',satellite:{wsPort:16623}}]
  useAppStore.setState({settings: {hosts} as Settings, sessionStatus:{desk:'stale'}})
  useSidekickLink.setState({status:'connected'})
  render(<SidekickLinkBadge/>)
  expect(screen.getByText('Sidekick link connected')).toBeVisible()
  expect(screen.getByText('Companion offline or unverified')).toBeVisible()
  act(() => useAppStore.setState({sessionStatus:{desk:'connected'}}))
  expect(screen.getByText('Companion link connected')).toBeVisible()
  act(() => useSidekickLink.setState({status:'disconnected'}))
  expect(screen.getByText('Companion link unverified')).toBeVisible()
})
