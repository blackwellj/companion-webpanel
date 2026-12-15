import {describe,it,expect} from 'vitest'
import {resolveMediaUrl} from './mediaUrl'
const origin='https://panel.example.net'
describe('media URLs',()=>{
 it('converts YouTube live videos and chat',()=>{
  const video=new URL(resolveMediaUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ','video','embed',origin,true,true)!)
  expect(video.hostname).toBe('www.youtube-nocookie.com');expect(video.pathname).toBe('/embed/dQw4w9WgXcQ');expect(video.searchParams.get('mute')).toBe('1')
  const chat=new URL(resolveMediaUrl('https://youtu.be/dQw4w9WgXcQ','chat','embed',origin)!)
  expect(chat.pathname).toBe('/live_chat');expect(chat.searchParams.get('embed_domain')).toBe('panel.example.net')
 })
 it('sets Twitch parent and normalizes channel embeds',()=>{
  const v=new URL(resolveMediaUrl('https://www.twitch.tv/example_channel','video','embed',origin)!)
  expect(v.hostname).toBe('player.twitch.tv');expect(v.searchParams.get('parent')).toBe('panel.example.net')
  expect(resolveMediaUrl('https://www.twitch.tv/embed/example_channel/chat','chat','embed',origin)).toContain('/embed/example_channel/chat')
 })
 it('rejects dangerous, same-origin and mixed content URLs',()=>{
  for(const u of ['javascript:alert(1)','file:///etc/passwd','data:text/html,hello','https://user:pass@example.com','https://panel.example.net/api/settings','http://other.example.net'])expect(resolveMediaUrl(u,'web','embed',origin)).toBeNull()
 })
 it('supports direct browser media and generic embed URLs',()=>{
  expect(resolveMediaUrl('https://media.example.net/live.m3u8','video','direct',origin)).toBe('https://media.example.net/live.m3u8')
  expect(resolveMediaUrl('https://media.example.net/player','web','embed',origin)).toBe('https://media.example.net/player')
  expect(resolveMediaUrl('https://media.example.net/player','chat','direct',origin)).toBeNull()
 })
})
