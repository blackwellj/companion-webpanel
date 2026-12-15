const fs = require('node:fs')
const assert = require('node:assert/strict')
const path = require('node:path')
const { companionRpc } = require('../packages/backend/dist/server/moduleActions.js')
const { readModuleCatalog } = require('../packages/backend/dist/server/moduleCatalog.js')
const template = require('../examples/commentators-expanded.json')

async function main() {
  const [input, output, companionLabel = 'AudioMixer', hostId, pageName = 'Commentators'] = process.argv.slice(2)
  assert.ok(input && output && path.resolve(input) !== path.resolve(output),
    'Usage: node scripts/prepare-commentators.cjs <existing-settings.json> <new-settings.json> [Companion-label] [Sidekick-host-id] [Companion-page-name]')
  const settings = JSON.parse(fs.readFileSync(input, 'utf8'))
  const host = settings.hosts.find(h => h.id === (hostId || settings.activeHostId)) ?? (!hostId && settings.hosts.length === 1 ? settings.hosts[0] : undefined)
  assert.ok(host, 'Select an existing Sidekick host ID')
  const port = host.httpPort ?? 8000
  const catalog = await readModuleCatalog(host.host, port)
  const matches = catalog.connections.filter(c => c.moduleId === 'behringer-xair' && c.label === companionLabel)
  assert.equal(matches.length, 1, 'Expected exactly one X-AIR Companion connection with that label')
  const [mixer] = matches
  const rpc = companionRpc(host.host, port)
  const pages = await rpc('subscription', 'pages.watch')
  const page = pages.order.findIndex(id => pages.pages[id]?.name === pageName)
  assert.ok(page >= 0, 'Companion page not found: ' + pageName)
  const panel = structuredClone(template)
  function bind(value) {
    if (!value || typeof value !== 'object') return
    if (value.hostId === 'companion-host') value.hostId = host.id
    if (value.connectionId === 'xair-connection') {
      value.connectionId = mixer.id
      const definitions = (value.requireOnline && value.options && 'theChannel' in value.options)
        ? catalog.feedbacks[mixer.id] : catalog.actions[mixer.id]
      assert.ok(definitions?.some(d => d.id === value.definitionId), 'Missing X-AIR control: ' + value.definitionId)
    }
    if (value.onlineConnectionId === 'xair-connection') value.onlineConnectionId = mixer.id
    if (value.label === 'xair-label') {
      value.label = mixer.label
      assert.ok(catalog.variables[mixer.label]?.some(v => v.id === value.name), 'Missing readback: ' + value.name)
    }
    for (const child of Object.values(value)) bind(child)
  }
  bind(panel)
  for (const el of panel.elements) {
    if (el.type !== 'companionButton') continue
    el.ref.page = page + 1
    assert.ok(pages.pages[pages.order[page]].controls[String(el.ref.row)]?.[String(el.ref.col)],
      'Expected a Companion button at row ' + (el.ref.row + 1) + ', column ' + (el.ref.col + 1))
  }
  settings.panels = [panel, ...settings.panels.filter(p => p.id !== panel.id)]
  fs.writeFileSync(output, JSON.stringify(settings, null, 2) + '\n', { flag: 'wx' })
  console.log('Wrote checked Commentators Expanded panel to a new settings file. No Companion or Sidekick settings were changed.')
}
main().catch(error => { console.error(error.message); process.exitCode = 1 })
