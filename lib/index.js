/**
 * dsh-theme-triptych — node half.
 *
 * Mounts as an ordinary host loader row in the deployment composition. It
 * serves the three wallpaper images over the deployment's own HTTP carrier
 * (`webServer`) so the browser theme can reference same-origin URLs, and owns
 * the volatile Config fields that persist the selected theme and the user's
 * custom palette. The browser half ships through exports["./client"] (see
 * src/client/index.js).
 *
 * The row is a hard injection of `webServer` (same as the client-modules node
 * half): without it the fiber parks until the carrier exists — a bare
 * ctx.get() at apply time races boot order and silently registers nothing.
 */
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import z from '@deepseek-ai/schemastery'

/** Package-root assets directory (lib/../assets). */
const ASSETS_DIR = fileURLToPath(new URL('../assets/', import.meta.url))

/** Route table: URL path → asset file. Keep in sync with src/client/index.js WALLPAPER URLs. */
const ROUTES = [
  { path: '/dsh-theme-triptych/nexus.jpg', file: 'image_nexus.jpg', contentType: 'image/jpeg' },
  { path: '/dsh-theme-triptych/comiket.jpg', file: 'image_comiket.jpg', contentType: 'image/jpeg' },
  { path: '/dsh-theme-triptych/ironcore.jpg', file: 'image_ironcore.jpg', contentType: 'image/jpeg' },
]

/** Hard dependency: the browser HTTP carrier (the fiber waits for it). */
export const inject = ['webServer']

/** Selectable theme preferences. `auto` follows DSH's own light/dark/system choice. */
const PREFERENCES = ['auto', 'nexus', 'comiket', 'ironcore', 'custom']

/** A six-digit hex color; the client normalizes the color-picker value before writing. */
function hexColor(fallback) {
  return z.string().pattern(/^#[0-9a-fA-F]{6}$/).default(fallback)
}

/**
 * Durable settings owned by this plugin. Both fields are volatile, so a
 * settings write updates the live client over synced configuration without
 * restarting the plugin. The Settings UI owns the color picker; `auto: false`
 * keeps the generic generated form off the Plugins page.
 */
export const Config = z.object({
  preference: z.union([...PREFERENCES]).default('auto').volatile(),
  customPalette: z.object({
    primary: hexColor('#8b9dff'),
    secondary: hexColor('#ff7eb6'),
    background: hexColor('#111827'),
    surface: hexColor('#1e293b'),
    text: hexColor('#f3f4f6'),
  }).default({}).volatile(),
})

/** Host plugin body. */
export function apply(ctx) {
  // The plugin ships its own settings row, so suppress the auto-generated form.
  ctx.inject(['settings'], (child) => {
    child.effect(() => child.settings.configure({ auto: false }, ctx.fiber))
  })

  const webServer = ctx.webServer
  for (const route of ROUTES) {
    const dispose = webServer.register({
      kind: 'exact',
      path: route.path,
      handler: async (req, res) => {
        try {
          const bytes = await readFile(ASSETS_DIR + route.file)
          res.writeHead(200, {
            'content-type': route.contentType,
            'content-length': String(bytes.length),
            'cache-control': 'public, max-age=86400',
          })
          res.end(bytes)
        } catch (err) {
          try {
            res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' })
            res.end('wallpaper not found')
          } catch (err2) {
            /* response already sent or connection gone */
          }
        }
      },
    })
    ctx.effect(() => dispose)
  }
}
