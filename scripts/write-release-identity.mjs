import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { resolveBuildIdentity } from '../packages/frontend/buildIdentity.mjs'

const identity = resolveBuildIdentity(fileURLToPath(new URL('../', import.meta.url)))
if (!identity.revision || identity.dirty !== false || identity.revision !== process.env.GITHUB_SHA) {
  throw new Error('Desktop candidate must come from a clean checkout of the workflow commit')
}
const directory = process.argv[2] ?? 'release'
await mkdir(directory, { recursive: true })
await writeFile(join(directory, 'BUILD-IDENTITY.json'), JSON.stringify(identity, null, 2) + '\n')
