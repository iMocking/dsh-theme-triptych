/**
 * Smoke test — no DSH runtime needed.
 *
 * 1. Checks the package is a DSH bundle: dsh.bundle.patch, a patch that inserts
 *    the package-root row, exported locale metadata, an icon, and the Host
 *    Config schema used for persisted theme settings.
 * 2. Materializes lib/client.js through the module-loader contract and
 *    exercises apply(ctx, syncedConfig) against fake theme/slot/configForms
 *    services. It checks: token-override theming over DSH's built-in palette,
 *    the custom palette derived from settings, only the Settings row (no
 *    sidebar), persistence of preference/palette through the settings form,
 *    and cleanup.
 * 3. Mounts the node half with a fake ctx and exercises each wallpaper route
 *    handler against the real asset files on disk.
 *
 * Run: node test/smoke.mjs  (after node scripts/build.mjs)
 */
import { readFile, stat } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import vm from 'node:vm'
import assert from 'node:assert/strict'

const read = (relative) => readFile(new URL(relative, import.meta.url), 'utf8')

/* ── 1. bundle contract ─────────────────────────────────────────────────── */
const pkg = JSON.parse(await read('../package.json'))
assert.equal(pkg.name, 'dsh-theme-triptych')
assert.equal(pkg.dsh?.manifestVersion, 1)
assert.equal(pkg.dsh?.bundle?.patch, './cordis.patch.yml')
assert.match(pkg.engines?.dsh ?? '', /\d/, 'engines.dsh declares the supported runtime')
assert.equal(pkg.exports['./icon'], './icon.svg')
assert.equal(pkg.exports['./locale/*.json'], './locale/*.json')
assert.equal(pkg.exports['./cordis.patch.yml'], './cordis.patch.yml')
assert.equal(pkg.dependencies?.['@deepseek-ai/schemastery'], '~3.21.0')
assert.ok(pkg.files.includes('cordis.patch.yml'), 'files ships the bundle patch')
assert.ok(pkg.files.includes('icon.svg'), 'files ships the icon')
assert.ok(pkg.files.includes('locale/*.json'), 'files ships the locale metadata')
for (const entry of pkg.dsh.client.inject ?? []) {
  assert.ok(!entry.includes('dsh-client-runtime'), `stale client inject edge: ${entry}`)
}

const patch = await read('../cordis.patch.yml')
assert.match(patch, /-\s*insert:/, 'bundle patch inserts a row')
assert.match(patch, /id:\s*dsh-theme-triptych\b/)
assert.match(patch, /name:\s*dsh-theme-triptych\b/)

for (const locale of ['en', 'zh']) {
  const meta = JSON.parse(await read(`../locale/${locale}.json`)).meta
  assert.ok(meta.title.trim().length > 0, `${locale} title is present`)
  assert.ok(meta.description.trim().length > 0, `${locale} description is present`)
}
const icon = await read('../icon.svg')
assert.match(icon, /^<svg[\s>]/)
assert.match(icon, /viewBox="0 0 36 36"/)
assert.ok((await stat(new URL('../icon.svg', import.meta.url))).size < 256 * 1024)
console.log('✓ bundle manifest: dsh.bundle.patch + locale metadata + icon')

/* ── 2. Host Config schema (persisted settings) ─────────────────────────── */
const nodeHalf = await import(new URL('../lib/index.js', import.meta.url))
assert.equal(typeof nodeHalf.apply, 'function')
assert.equal(typeof nodeHalf.inject, 'object')
assert.equal(nodeHalf.inject[0], 'webServer', 'node half must inject webServer')
assert.ok(nodeHalf.Config, 'node half exports the Host Config schema')

const palette = {
  primary: '#112233', secondary: '#445566', background: '#000000',
  surface: '#111111', text: '#eeeeee',
}
const resolved = nodeHalf.Config({ preference: 'custom', customPalette: palette })
assert.equal(resolved.preference.get(), 'custom')
assert.deepEqual({ ...resolved.customPalette.get() }, palette)
const empty = nodeHalf.Config({})
assert.equal(empty.preference.get(), 'auto', 'default follows DSH built-in appearance')
assert.equal(empty.customPalette.get().primary, '#8b9dff')
assert.equal(nodeHalf.Config['~standard'].validate({ customPalette: { primary: 'red' } }).issues?.length > 0, true)
for (const rejected of ['system', 'light', 'dark', 'bogus']) {
  assert.throws(() => nodeHalf.Config({ preference: rejected }), `preference "${rejected}" is not in the schema`)
}
console.log('✓ Host Config: volatile preference + validated custom palette defaults')

/* ── 3. client bundle contract ─────────────────────────────────────────── */
const bundle = await read('../lib/client.js')

let registered
const createdStyles = []
const fakeDocument = {
  createElement: () => ({ textContent: '', remove() {} }),
  head: { appendChild: (node) => createdStyles.push(node) },
}
const fakeWindow = {
  __ModuleLoader__: { load: (handoff) => { registered = handoff } },
}
vm.runInContext(bundle, vm.createContext({ window: fakeWindow, document: fakeDocument, console }))
assert.ok(registered, 'bundle must register via window.__ModuleLoader__.load')
assert.equal(registered.id, 'dsh-theme-triptych')

const fakeReact = {
  createElement: (type, props, ...children) => ({ type, props: { ...props, children } }),
  useState: (initial) => [typeof initial === 'function' ? initial() : initial, () => {}],
  useEffect: () => {},
  Fragment: Symbol('fragment'),
}
const clientExports = registered.factory((spec) => {
  if (spec === 'react') return fakeReact
  throw new Error('unexpected require: ' + spec)
})
assert.equal(typeof clientExports.apply, 'function', 'client must export apply')
// Cross-realm array (vm context) — compare members, not prototypes.
assert.deepEqual(Array.from(clientExports.inject), ['theme', 'slots', 'configForms'])
console.log('✓ client bundle: factory registers and exposes apply/inject')

/* exercise apply() against fake theme/slot/config services */
const themeSubscribers = new Set()
const overrides = new Map()
let overrideSeq = 0
let basePreference = 'system'
let revision = 0

function publishTheme() {
  revision += 1
  const snapshot = { preference: basePreference, themes: [], revision }
  for (const fn of Array.from(themeSubscribers)) fn(snapshot)
}

const fakeTheme = {
  overrideTokens(source, tokens) {
    for (const [name, value] of Object.entries(tokens)) {
      if (typeof value !== 'object' || value === null || typeof value.light !== 'string' || typeof value.dark !== 'string') {
        throw new TypeError('theme override "' + name + '" must map to a { light, dark } pair')
      }
    }
    const layer = { seq: ++overrideSeq, tokens: structuredClone(tokens) }
    overrides.set(source, layer)
    publishTheme()
    return () => {
      if (overrides.get(source) !== layer) return
      overrides.delete(source)
      publishTheme()
    }
  },
  getTheme: () => ({ preference: basePreference, themes: [], revision }),
  setTheme(id) {
    if (id !== 'system' && id !== 'light' && id !== 'dark') {
      throw new Error('ThemeRuntime only persists built-in preferences, got: ' + id)
    }
    if (basePreference === id) return
    basePreference = id
    publishTheme()
  },
}

function makeRef(initial) {
  let value = initial
  const subscribers = new Set()
  return {
    get: () => value,
    subscribe: (fn) => { subscribers.add(fn); return () => { subscribers.delete(fn) } },
    __set(next) {
      value = next
      for (const fn of Array.from(subscribers)) fn()
    },
  }
}

const paletteRef = makeRef({ ...empty.customPalette.get() })
const preferenceRef = makeRef('auto')
const config = { preference: preferenceRef, customPalette: paletteRef }

const formWrites = []
let formValue = { preference: 'auto', customPalette: { ...paletteRef.get() } }
const fakeForm = {
  set: async (field, value) => {
    formWrites.push({ field, value })
    formValue = { ...formValue, [field]: value }
    if (field === 'preference') preferenceRef.__set(value)
    else if (field === 'customPalette') paletteRef.__set({ ...value })
    return true
  },
  getSnapshot: () => ({ status: 'ready', value: formValue, revision: formWrites.length, writable: true }),
  subscribe: () => () => {},
}
const fakeConfigForms = {
  get: (entryId) => {
    assert.equal(entryId, 'dsh-theme-triptych', 'settings namespace is the bundle row id')
    return fakeForm
  },
}

const slotInjections = []
const slotRegistrations = []
const fakeSlots = {
  inject(slotName, register) {
    slotInjections.push(slotName)
    register()
  },
  register(options, component) {
    slotRegistrations.push({ options, component })
    return () => {}
  },
}
const cleanups = []
const fakeCtx = {
  theme: fakeTheme,
  slots: fakeSlots,
  configForms: fakeConfigForms,
  effect(fn) {
    const cleanup = fn()
    if (typeof cleanup === 'function') cleanups.push(cleanup)
  },
  on(eventName, listener) {
    if (eventName === 'theme/change') themeSubscribers.add(listener)
    return () => themeSubscribers.delete(listener)
  },
}
const tick = () => new Promise((resolve) => setTimeout(resolve, 0))
const lastOverride = () => overrides.get('dsh-theme-triptych')?.tokens

clientExports.apply(fakeCtx, config)

assert.equal(overrides.size, 0, 'auto starts with no token override')
assert.equal(slotInjections.length, 1, 'only one slot is injected')
assert.equal(slotInjections[0], 'settings.general.item')
assert.equal(slotRegistrations.length, 1, 'only one switcher entry is registered')
const registration = slotRegistrations[0]
assert.equal(registration.options.name, 'settings.general.item')
assert.equal(registration.options.id, 'dsh-theme-triptych-appearance')
assert.equal(registration.options.order, 11)
assert.equal(typeof registration.component, 'function')
assert.ok(!slotInjections.includes('sidebar.footer.action'), 'no sidebar.footer.action contribution')
assert.equal(slotRegistrations.some((entry) => entry.options.name.startsWith('sidebar.')), false)

const face = registration.options.inject()
const first = face.snapshot()
assert.equal(first.preference, 'auto')
assert.deepEqual({ ...first.palette }, { ...empty.customPalette.get() })
let notified = null
const unsubscribe = face.subscribe((value) => { notified = value })
face.setTheme('nexus')
await tick()
assert.equal(face.snapshot().preference, 'nexus')
assert.equal(face.snapshot().preference, notified?.preference ?? face.snapshot().preference)
assert.equal(basePreference, 'dark', 'NEXUS requests the dark built-in base scheme')
assert.equal(formWrites.filter((w) => w.field === 'preference').at(-1).value, 'nexus')
assert.equal(preferenceRef.get(), 'nexus', 'theme choice is persisted through the settings form')
const nexusTokens = lastOverride()
assert.ok(nexusTokens, 'NEXUS applies an override-token layer')
assert.equal(typeof nexusTokens['--dsw-alias-bg-base'].light, 'string')
assert.equal(nexusTokens['--dsw-alias-bg-base'].dark, 'rgba(10, 14, 26, 0.35)')
assert.ok(nexusTokens['--dsw-theme-wallpaper'].dark.includes('/dsh-theme-triptych/nexus.jpg'))
unsubscribe()

// Using DSH's own built-in appearance while our theme is active drops our
// override and persists `auto` (the built-in choice stays visible).
fakeTheme.setTheme('light')
await tick()
assert.equal(face.snapshot().preference, 'auto')
assert.equal(overrides.size, 0, 'choosing a built-in appearance removes the override')
assert.equal(formWrites.filter((w) => w.field === 'preference').at(-1).value, 'auto')
assert.equal(preferenceRef.get(), 'auto')

// A persisted choice arriving from the Host (e.g. reload) applies the theme.
preferenceRef.__set('comiket')
assert.equal(face.snapshot().preference, 'comiket')
assert.equal(lastOverride()['--dsw-alias-bg-base'].light, 'rgba(250, 248, 245, 0.4)')
assert.equal(lastOverride()['--dsw-alias-bg-base'].dark, 'rgba(250, 248, 245, 0.4)')
assert.equal(basePreference, 'light')

// A saved palette arriving from the Host updates the stored custom palette;
// the active COMIKET layer is unaffected until CUSTOM is selected.
paletteRef.__set({ ...palette })
assert.deepEqual({ ...face.snapshot().palette }, palette)
assert.equal(lastOverride()['--dsw-alias-brand-primary'].light, '#ff6b2b')

// Selecting CUSTOM and saving a palette persists both and recolorizes the live layer.
face.setTheme('custom')
await tick()
assert.equal(face.snapshot().preference, 'custom')
assert.equal(lastOverride()['--dsw-alias-brand-primary'].dark, '#112233')
assert.equal(lastOverride()['--dsw-alias-bg-base'].dark, 'rgba(0, 0, 0, 1)')
const nextPalette = { primary: '#aa3300', secondary: '#00aaff', background: '#fafafa', surface: '#ffffff', text: '#202020' }
const accepted = await face.applyPalette(nextPalette)
assert.equal(accepted, true)
assert.ok(formWrites.some((w) => w.field === 'customPalette'))
assert.equal(face.snapshot().preference, 'custom')
assert.equal(basePreference, 'light', 'custom palette with a light background asks for light')
assert.equal(lastOverride()['--dsw-alias-brand-primary'].light, '#aa3300')
assert.equal(lastOverride()['--dsw-alias-bg-base'].light, 'rgba(250, 250, 250, 1)')
assert.deepEqual({ ...face.snapshot().palette }, nextPalette)

/* render the Settings row from its real registration */
function collect(node, type, out = []) {
  if (node === null || node === undefined || node === false) return out
  if (Array.isArray(node)) {
    for (const child of node) collect(child, type, out)
    return out
  }
  if (typeof node !== 'object') return out
  if (typeof node.type === 'function') {
    collect(node.type(node.props), type, out)
    return out
  }
  if (node.type === type) out.push(node)
  collect(node.props?.children, type, out)
  return out
}

const row = registration.component({
  snapshot: () => ({ preference: 'auto', palette: { ...empty.customPalette.get() } }),
  subscribe: () => () => {},
  setTheme: () => {},
  applyPalette: async () => true,
})
const systemButtons = collect(row, 'button')
assert.equal(systemButtons.length, 5, 'three theme cards, custom card, and System')
assert.deepEqual(systemButtons.map((button) => button.props['aria-pressed']), [false, false, false, false, true])
assert.equal(systemButtons[3].props['data-active'], undefined)
assert.equal(collect(row, 'input').length, 0, 'editor stays closed while no custom theme is selected')

const customRow = registration.component({
  snapshot: () => ({ preference: 'custom', palette: { ...empty.customPalette.get() } }),
  subscribe: () => () => {},
  setTheme: () => {},
  applyPalette: async () => true,
})
const customButtons = collect(customRow, 'button').filter((button) => button.props['aria-pressed'] !== undefined)
assert.deepEqual(customButtons.map((button) => button.props['aria-pressed']), [false, false, false, true, false])
const editors = collect(customRow, 'div').filter((node) => node.props?.role === 'group')
assert.equal(editors.length, 1, 'the CUSTOM card shows the inline palette editor')
const colorInputs = collect(editors[0], 'input')
assert.equal(colorInputs.length, 5, 'five color pickers')
assert.deepEqual(colorInputs.map((input) => input.props['aria-label']), ['主色', '次色', '背景色', '面板色', '文字色'])
assert.ok(collect(customRow, 'button').some((button) => JSON.stringify(button.props.children).includes('应用配色')))

assert.equal(createdStyles.length, 1, 'one fiber-owned style element is appended')
assert.ok(createdStyles[0].textContent.includes('--dsw-theme-wallpaper'))
assert.ok(createdStyles[0].textContent.includes('.dswt-editor'))

// Teardown removes the override layer and does not overwrite the saved choice.
const writesBeforeTeardown = formWrites.length
for (const cleanup of cleanups) cleanup()
assert.equal(themeSubscribers.size, 0, 'theme listener is released')
assert.equal(overrides.size, 0, 'the override layer is removed on teardown')
assert.equal(formWrites.length, writesBeforeTeardown, 'teardown does not overwrite the saved preference')
console.log('✓ client apply: token-override themes + custom palette, persistence, one Settings row, no sidebar entry')

/* ── 4. node half routes ───────────────────────────────────────────────── */
const routes = []
const nodeCleanups = []
const injectedServices = []
const configPolicies = []
const fakeWebServer = {
  register: (route) => {
    routes.push(route)
    return () => {}
  },
}
const nodeCtx = {
  webServer: fakeWebServer,
  effect: (fn) => { nodeCleanups.push(fn()) },
  inject: (services, callback) => {
    injectedServices.push(services)
    callback({
      effect: (fn) => { nodeCleanups.push(fn()) },
      settings: {
        configure: (policy, owner) => {
          configPolicies.push({ policy, owner })
          return () => {}
        },
      },
    })
  },
}
nodeHalf.apply(nodeCtx)
assert.equal(routes.length, 3, 'three wallpaper routes registered')
assert.equal(injectedServices[0][0], 'settings', 'settings is injected for the presentation policy')
assert.equal(configPolicies[0].policy.auto, false, 'auto-generated settings form is suppressed')
for (const route of routes) {
  assert.equal(route.kind, 'exact')
  assert.ok(route.path.startsWith('/dsh-theme-triptych/'), route.path)
}
console.log('✓ node half: 3 exact routes registered:', routes.map((r) => r.path).join(', '))

// Exercise every handler against the real asset file.
for (const route of routes) {
  let status = 0
  let headers = null
  const chunks = []
  const fakeRes = {
    writeHead: (code, h) => { status = code; headers = h },
    end: (body) => { chunks.push(body) },
  }
  await route.handler({}, fakeRes)
  assert.equal(status, 200, `${route.path} must answer 200`)
  assert.equal(headers['content-type'], 'image/jpeg')
  const body = Buffer.concat(chunks.map((c) => (Buffer.isBuffer(c) ? c : Buffer.from(c))))
  assert.ok(body.length > 100000, `${route.path} must serve a real image (got ${body.length} bytes)`)
  assert.equal(body[0], 0xff, 'JPEG magic byte 0')
  assert.equal(body[1], 0xd8, 'JPEG magic byte 1')
  console.log(`  ${route.path} → 200, ${body.length} bytes, ${headers['content-type']}`)
}

console.log('\nAll smoke tests passed.')
