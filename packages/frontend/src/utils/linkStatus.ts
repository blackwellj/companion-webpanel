import { create } from 'zustand'

export type SidekickLink = 'connecting' | 'connected' | 'disconnected'
export const useSidekickLink = create<{ status: SidekickLink }>(() => ({ status: 'connecting' }))

export function sidekickLinkLabel(status: SidekickLink): string {
  switch (status) {
    case 'connected': return 'Sidekick link connected'
    case 'connecting': return 'Sidekick link connecting'
    case 'disconnected': return 'Sidekick link disconnected'
  }
}

export function companionLinkLabel(status: string | undefined, enabled = true): string {
  if (!enabled && status !== 'connected' && status !== 'connecting') return 'Not connected (auto-connect off)'
  switch (status) {
    case 'connected': return 'Link connected'
    case 'connecting': return 'Connecting'
    case 'stale': return 'Link lost or stale'
    case 'error': return 'Link error'
    case 'caps-disabled': return 'Subscriptions disabled'
    default: return 'Link not verified'
  }
}
