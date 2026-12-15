type BuildIdentity = { version: string; revision: string | null; dirty: boolean | null }
declare const __SIDEKICK_BUILD__: BuildIdentity

export function sidekickBuildLabel(info: BuildIdentity = __SIDEKICK_BUILD__): string {
  const { version, revision, dirty } = info
  return `${version} · ${revision ?? 'revision unavailable'}${dirty ? ' (local changes)' : ''}`
}
