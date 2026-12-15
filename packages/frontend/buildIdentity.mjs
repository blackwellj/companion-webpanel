import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

export function resolveBuildIdentity(root) {
  const { version } = JSON.parse(readFileSync(join(root, 'packages/electron/package.json'), 'utf8'))
  const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()
  try {
    const revision = git('rev-parse', '--verify', 'HEAD')
    const dirty = Boolean(git('status', '--porcelain', '--untracked-files=normal'))
    return { version, revision, dirty }
  } catch {
    return { version, revision: null, dirty: null }
  }
}
