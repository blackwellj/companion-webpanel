import { fireEvent, render, screen, within } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import type { MediaElement } from '@cwp/shared'
import { MediaProps } from './MediaProps'

vi.mock('../../utils/liveVariables', () => ({ useLiveVariable: () => null }))
const base:MediaElement = {type:'media',id:'clip',text:'Clip',mediaKind:'video',source:'direct',url:'https://example.org/video.mp4',x:0,y:0,w:480,h:260,z:0}

it('can preview direct video without entering View',()=>{
  render(<MediaProps element={base} panelId="panel"/>)
  fireEvent.click(screen.getByRole('button',{name:'Preview source'}))
  const dialog=screen.getByRole('dialog',{name:'Preview source'})
  expect(dialog.querySelector('video')).toHaveAttribute('src',base.url)
  expect(within(dialog).getByRole('link',{name:'Open in browser'})).toHaveAttribute('href',base.url)
  fireEvent.click(within(dialog).getByRole('button',{name:'Close'}))
  expect(dialog).not.toBeInTheDocument()
})

it('explains an unsupported source beside the authoring field and disables preview',()=>{
  render(<MediaProps element={{...base,url:'rtsp://example.org/stream'}} panelId="panel"/>)
  expect(screen.getByRole('alert')).toHaveTextContent(/Unsupported source.*RTSP/)
  expect(screen.getByRole('button',{name:'Preview source'})).toBeDisabled()
})
