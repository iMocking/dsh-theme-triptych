window.__ModuleLoader__.load({
  id: "dsh-theme-triptych",
  factory: (require) => {
    "use strict";
    var module = { exports: {} };
    var exports = module.exports;
    Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });
    var React = require("react");
/**
 * dsh-theme-triptych — browser half (plain JS, no build-time imports).
 *
 * scripts/build.mjs wraps this file into lib/client.js with the
 * __ModuleLoader__.load factory contract; the wrapper injects `React`
 * via require("react") and assigns exports.apply / exports.inject.
 * Keep this file free of import/export statements.
 *
 * What it does:
 *  1. theme.register — three themes (NEXUS dark / COMIKET light / IRONCORE dark)
 *     plus a CUSTOM theme derived from the user's persisted color palette,
 *     mapping them onto the DSH --dsw-alias-* tokens. A custom token
 *     --dsw-theme-wallpaper carries the wallpaper URL; the theme presenter
 *     applies any active-theme token to <body> inline CSS variables, so
 *     switching themes swaps the palette and wallpaper with zero DOM code.
 *  2. One <style> element (fiber-owned) with the body wallpaper rule and the
 *     switcher UI styles; removed on plugin stop (the module system also tags
 *     and claims it for HMR bookkeeping).
 *  3. One additive switcher entry point:
 *       - settings.general.item row "外观主题 / Theme" (order 11, right after
 *         the built-in Appearance row) with three wallpaper cards, a custom
 *         palette card + inline color editor, and System.
 *     It is an additive list entry — replaceRisk none; nothing shipped is
 *     shadowed. The plugin deliberately adds no sidebar entry.
 *  4. Persistence: the Host Config (src/index.js) declares volatile
 *     `preference` and `customPalette`. The browser receives them as synced
 *     config and sends edits through ctx.configForms, so both the chosen theme
 *     and custom colors survive a reload or DSH restart.
 */

/* ── palettes (verbatim from keyshub.top / isolo-news web/src/config/themes.ts) ── */

const THEME_SPECS = [
  {
    id: 'nexus', displayName: 'NEXUS', colorScheme: 'dark', wallpaper: '/dsh-theme-triptych/nexus.jpg',
    // Transparency model: the backdrop is nearly open so the wallpaper reads
    // clearly; only content surfaces (message cards, inputs) keep a
    // semi-transparent mask for legibility, and popovers stay near-opaque.
    alpha: { base: 0.35, layer1: 0.78, layer2: 0.7, overlay: 0.94, sidebar: 0.66 },
    colors: {
      primary: '#00f0ff', primaryDark: '#00b8c5', secondary: '#ff2d95', bgBase: '#0a0e1a', bgLayer1: '#151c2e',
      bgLayer2: '#1a2035', bgTertiary: '#1a2035', bgOverlay: '#1e2640', sidebar: '#111827',
      border1: 'rgba(0, 240, 255, 0.15)', border2: 'rgba(0, 240, 255, 0.4)',
      text1: '#e8edf5', text2: '#8892a8', text3: '#5a6478', success: '#00ff88', warn: '#ffaa00', error: '#ff3366',
    },
  },
  {
    id: 'comiket', displayName: 'COMIKET', colorScheme: 'light', wallpaper: '/dsh-theme-triptych/comiket.jpg',
    // Deeper orange for selection text/outline: #ff6b2b on the paper surface
    // only reaches ~2.7:1, while this keeps the brand hue at >4.5:1.
    selectedAccent: '#b84516',
    alpha: { base: 0.4, layer1: 0.82, layer2: 0.76, overlay: 0.95, sidebar: 0.7 },
    colors: {
      primary: '#ff6b2b', primaryDark: '#cc5522', secondary: '#3b9eff', bgBase: '#faf8f5', bgLayer1: '#ffffff',
      bgLayer2: '#ebe6de', bgTertiary: '#ebe6de', bgOverlay: '#ffffff', sidebar: '#f2eee8',
      border1: 'rgba(0, 0, 0, 0.1)', border2: 'rgba(0, 0, 0, 0.24)',
      text1: '#2a2520', text2: '#6b6158', text3: '#9e958b', success: '#22c55e', warn: '#f59e0b', error: '#ef4444',
    },
  },
  {
    id: 'ironcore', displayName: 'IRONCORE', colorScheme: 'dark', wallpaper: '/dsh-theme-triptych/ironcore.jpg',
    alpha: { base: 0.35, layer1: 0.78, layer2: 0.7, overlay: 0.94, sidebar: 0.66 },
    colors: {
      primary: '#f0a030', primaryDark: '#c08020', secondary: '#4ecdc4', bgBase: '#121418', bgLayer1: '#1e2128',
      bgLayer2: '#22262e', bgTertiary: '#22262e', bgOverlay: '#282c35', sidebar: '#1a1d24',
      border1: 'rgba(240, 160, 48, 0.12)', border2: 'rgba(240, 160, 48, 0.36)',
      text1: '#d8dce5', text2: '#808898', text3: '#555c6c', success: '#4ecdc4', warn: '#f0a030', error: '#e74c5e',
    },
  },
]

/* ── custom palette defaults + persisted settings shape ── */

/** Initial custom palette; also the fallback for any malformed stored value. */
const CUSTOM_DEFAULTS = Object.freeze({
  primary: '#8b9dff',
  secondary: '#ff7eb6',
  background: '#111827',
  surface: '#1e293b',
  text: '#f3f4f6',
})

/** Fields in the palette, in editor order. Keys are palette names; labels are UI copy. */
const PALETTE_FIELDS = [
  ['primary', '主色', '按钮、链接、焦点'],
  ['secondary', '次色', '辅助强调色'],
  ['background', '背景色', '页面底色'],
  ['surface', '面板色', '卡片与输入框'],
  ['text', '文字色', '正文文字'],
]

/** Values accepted by the Host schema for the saved theme preference. */
const PREFERENCE_VALUES = ['auto', 'nexus', 'comiket', 'ironcore', 'custom']

const TRIPTYCH_THEMES = ['nexus', 'comiket', 'ironcore', 'custom']

/* ── helpers ── */

function hexToRgb(hex) {
  const h = String(hex).replace('#', '')
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h
  const n = parseInt(full, 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

function hexToRgba(hex, alpha) {
  const rgb = hexToRgb(hex)
  return 'rgba(' + rgb[0] + ', ' + rgb[1] + ', ' + rgb[2] + ', ' + alpha + ')'
}

function rgbToHex(r, g, b) {
  return '#' + [r, g, b].map((value) => {
    const n = Math.max(0, Math.min(255, Math.round(value)))
    return n.toString(16).padStart(2, '0')
  }).join('')
}

/** Mix two six-digit hex colors; amount 0 returns a, 1 returns b. */
function mixHex(a, b, amount) {
  const left = hexToRgb(a)
  const right = hexToRgb(b)
  return rgbToHex(
    left[0] + (right[0] - left[0]) * amount,
    left[1] + (right[1] - left[1]) * amount,
    left[2] + (right[2] - left[2]) * amount,
  )
}

function relativeLuminance(hex) {
  const channels = hexToRgb(hex).map((value) => {
    const c = value / 255
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)
  })
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2]
}

function contrastRatio(a, b) {
  const left = relativeLuminance(a)
  const right = relativeLuminance(b)
  return (Math.max(left, right) + 0.05) / (Math.min(left, right) + 0.05)
}

function normalizeHex(value, fallback) {
  const text = typeof value === 'string' ? value.trim() : ''
  return /^#[0-9a-fA-F]{6}$/.test(text) ? text.toLowerCase() : fallback
}

/** Read a palette from either a stored value or a draft; malformed entries keep the default. */
function paletteFrom(value) {
  const source = value !== null && typeof value === 'object' ? value : {}
  return {
    primary: normalizeHex(source.primary, CUSTOM_DEFAULTS.primary),
    secondary: normalizeHex(source.secondary, CUSTOM_DEFAULTS.secondary),
    background: normalizeHex(source.background, CUSTOM_DEFAULTS.background),
    surface: normalizeHex(source.surface, CUSTOM_DEFAULTS.surface),
    text: normalizeHex(source.text, CUSTOM_DEFAULTS.text),
  }
}

function samePalette(a, b) {
  return a.primary === b.primary && a.secondary === b.secondary && a.background === b.background
    && a.surface === b.surface && a.text === b.text
}

/** Pick black or white text for a filled accent swatch in the preview. */
function readableOn(background) {
  return relativeLuminance(background) > 0.42 ? '#0b1020' : '#ffffff'
}

/** Ensure selection text/outline stays readable on the user's background. */
function readableAccent(primary, background) {
  let accent = primary
  const towards = relativeLuminance(background) < 0.5 ? '#ffffff' : '#000000'
  for (let step = 0; step < 8 && contrastRatio(accent, background) < 4.5; step += 1) {
    accent = mixHex(accent, towards, 0.2)
  }
  return accent
}

function isTriptychTheme(id) {
  return TRIPTYCH_THEMES.indexOf(id) !== -1
}

/** Build a theme definition from the saved custom palette. */
function buildCustomThemeDef(palette) {
  const p = paletteFrom(palette)
  const isLight = relativeLuminance(p.background) > 0.32
  const layer2 = mixHex(p.surface, p.text, 0.08)
  return buildThemeDef({
    id: 'custom',
    displayName: 'CUSTOM',
    colorScheme: isLight ? 'light' : 'dark',
    // The custom palette is solid-color only: no wallpaper behind its surfaces.
    wallpaper: null,
    alpha: { base: 1, layer1: 1, layer2: 1, overlay: 1, sidebar: 1 },
    selectedAccent: readableAccent(p.primary, p.background),
    colors: {
      primary: p.primary,
      primaryDark: mixHex(p.primary, '#000000', 0.24),
      secondary: p.secondary,
      bgBase: p.background,
      bgLayer1: p.surface,
      bgLayer2: layer2,
      bgTertiary: layer2,
      bgOverlay: mixHex(p.surface, p.text, 0.12),
      sidebar: mixHex(p.background, p.surface, 0.45),
      border1: hexToRgba(p.primary, isLight ? 0.28 : 0.22),
      border2: hexToRgba(p.primary, isLight ? 0.55 : 0.45),
      text1: p.text,
      text2: mixHex(p.text, p.background, 0.3),
      text3: mixHex(p.text, p.background, 0.45),
      success: isLight ? '#15803d' : '#00ff88',
      warn: isLight ? '#b45309' : '#ffaa00',
      error: isLight ? '#dc2626' : '#ff3366',
    },
  })
}

function buildThemeDef(spec) {
  const c = spec.colors
  const a = spec.alpha
  return {
    id: spec.id,
    displayName: spec.displayName,
    colorScheme: spec.colorScheme,
    tokens: {
      /* ── surfaces ── */
      '--dsw-alias-bg-base': hexToRgba(c.bgBase, a.base),
      '--dsw-alias-bg-layer-1': hexToRgba(c.bgLayer1, a.layer1),
      '--dsw-alias-bg-layer-2': hexToRgba(c.bgLayer2, a.layer2),
      '--dsw-alias-bg-layer-3': hexToRgba(c.bgLayer2, 0.92),
      '--dsw-alias-bg-overlay': hexToRgba(c.bgOverlay, a.overlay),
      '--dsw-specific-sidebar-fill': hexToRgba(c.sidebar, a.sidebar),
      /* ── strokes ── */
      '--dsw-alias-border-l1': c.border1,
      '--dsw-alias-border-l2': c.border2,
      '--dsw-alias-border-l2-darkmode-thin': c.border1,
      '--dsw-alias-border-l3': hexToRgba(c.primary, 0.3),
      '--dsw-alias-border-l4': hexToRgba(c.primary, 0.4),
      /* ── brand / labels ── */
      '--dsw-alias-brand-primary': c.primary,
      '--dsw-alias-label-primary': c.text1,
      '--dsw-alias-label-secondary': c.text2,
      '--dsw-alias-label-tertiary': c.text3,
      '--dsw-alias-label-caption': c.text3,
      '--dsw-alias-label-dimmed': c.text3,
      /* ── state accents ──
         business-primary is the UI's main interactive accent: active
         conversation tab text/bar, active folder icon, tool status, composer
         caret and pending dot — it must be the theme's PRIMARY hue (e.g.
         COMIKET orange), not the secondary. */
      '--dsw-alias-state-success-primary': c.success,
      '--dsw-alias-state-warn-primary': c.warn,
      '--dsw-alias-state-error-primary': c.error,
      '--dsw-alias-state-business-primary': c.primary,
      '--dsw-alias-state-business-tertiary': hexToRgba(c.primary, 0.18),
      /* ── buttons (composer + generic) ──
         info-fill is the composer send circle (white glyph is hard-coded, so
         it uses the darker primary variant for contrast); tool-bar fill drives
         the composer tool-row buttons. */
      '--dsw-alias-button-info-fill': c.primaryDark,
      '--dsw-alias-button-info-hover': c.primary,
      '--dsw-alias-button-primary-fill': c.primary,
      '--dsw-alias-button-primary-hover': c.primaryDark,
      '--dsw-alias-button-primary-dimmed': hexToRgba(c.primary, 0.35),
      '--dsw-alias-button-tool-bar-fill': hexToRgba(c.primary, 0.22),
      '--dsw-alias-button-tool-bar-hover': hexToRgba(c.primary, 0.34),
      '--dsw-alias-button-tool-bar-fill-invisible': hexToRgba(c.primary, 0.13),
      '--dsw-alias-button-ghost-active-fill': hexToRgba(c.primary, 0.14),
      '--dsw-alias-button-ghost-active-hover': hexToRgba(c.primary, 0.2),
      '--dsw-alias-button-ghost-active-border': hexToRgba(c.primary, 0.45),
      '--dsw-alias-button-floating-fill': hexToRgba(c.bgLayer1, 0.92),
      '--dsw-alias-button-floating-hover': hexToRgba(c.bgLayer2, 0.92),
      /* ── interactive hovers (message actions, chips, lists) ── */
      '--dsw-alias-interactive-bg-hover': hexToRgba(c.primary, 0.1),
      '--dsw-alias-interactive-bg-hover-solid': hexToRgba(c.primary, 0.18),
      '--dsw-alias-interactive-bg-active': hexToRgba(c.primary, 0.16),
      '--dsw-alias-interactive-bg-hover-accent': hexToRgba(c.primary, 0.22),
      /* ── system output cards: code blocks, tool status, bubbles ── */
      '--dsw-alias-markdown-code-block': hexToRgba(c.bgTertiary, 0.82),
      '--dsw-alias-markdown-code-block-banner': hexToRgba(c.bgTertiary, 0.9),
      '--dsw-alias-markdown-inline-code': hexToRgba(c.bgTertiary, 0.75),
      '--dsw-alias-markdown-tag': hexToRgba(c.bgTertiary, 0.75),
      '--dsw-alias-markdown-placeholder': hexToRgba(c.bgTertiary, 0.55),
      '--dsw-alias-markdown-citation': hexToRgba(c.bgTertiary, 0.6),
      /* ── specific seats: input card, message bubbles, attach, nav ── */
      '--dsw-specific-input-major': hexToRgba(c.bgLayer1, 0.9),
      '--dsw-specific-bubble': hexToRgba(c.bgLayer1, 0.85),
      '--dsw-specific-bubble-highlight': hexToRgba(c.bgLayer2, 0.85),
      '--dsw-specific-selector': hexToRgba(c.primary, 0.22),
      '--dsw-specific-tip': hexToRgba(c.bgTertiary, 0.7),
      '--dsw-specific-sidebar-nav-item-active': hexToRgba(c.primary, 0.14),
      '--dsw-specific-sidebar-nav-item-hover': hexToRgba(c.primary, 0.09),
      '--dsw-specific-sidebar-nav-item-active-accent': hexToRgba(c.primary, 0.3),
      /* ── wallpaper (custom token consumed by the WALLPAPER_CSS rule) ── */
      '--dsw-theme-wallpaper': spec.wallpaper ? "url('" + spec.wallpaper + "')" : 'none',
      '--dsw-theme-selected-accent': spec.selectedAccent ?? c.primary,
    },
  }
}

/* ── styles ── */

const WALLPAPER_CSS = `
body {
  background-image: var(--dsw-theme-wallpaper, none);
  background-size: cover;
  background-position: center;
  background-attachment: fixed;
  background-repeat: no-repeat;
}
`

const UI_CSS = `
.dswt-row { display: flex; flex-direction: column; gap: 10px; padding: 4px 0 14px; }
.dswt-title { font-size: 13px; font-weight: 500; color: var(--dsw-alias-label-secondary); }
.dswt-cards { display: flex; gap: 10px; flex-wrap: wrap; }
.dswt-card { display: flex; flex-direction: column; align-items: center; gap: 5px; padding: 6px; border: none; background: transparent; border-radius: 10px; cursor: pointer; }
.dswt-card:hover { background: var(--dsw-alias-bg-layer-2); }
.dswt-preview { width: 108px; height: 60px; border-radius: 8px; background-size: cover; background-position: center; border: 1px solid var(--dsw-alias-border-l1); position: relative; overflow: hidden; box-sizing: border-box; }
.dswt-dots { position: absolute; left: 6px; bottom: 6px; display: flex; gap: 4px; }
.dswt-dot { width: 10px; height: 10px; border-radius: 50%; box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.4); }
.dswt-name { font-size: 12px; color: var(--dsw-alias-label-primary); text-align: center; }
.dswt-card[data-active='true'] .dswt-preview { outline: 2px solid var(--dsw-theme-selected-accent); outline-offset: 1px; }
.dswt-card[data-active='true'] .dswt-name { color: var(--dsw-theme-selected-accent); }
.dswt-system .dswt-preview { background: linear-gradient(135deg, var(--dsw-alias-bg-layer-1), var(--dsw-alias-bg-layer-2)); display: flex; align-items: center; justify-content: center; }
.dswt-system-mark { font-size: 24px; line-height: 1; opacity: 0.8; color: var(--dsw-alias-label-secondary); }
.dswt-editor { display: flex; flex-direction: column; gap: 10px; padding: 12px; border: 1px solid var(--dsw-alias-border-l1); border-radius: 12px; background: var(--dsw-alias-bg-layer-1); }
.dswt-editor-head { display: flex; flex-direction: column; gap: 2px; }
.dswt-editor-title { font-size: 13px; font-weight: 500; color: var(--dsw-alias-label-primary); }
.dswt-editor-hint { font-size: 12px; line-height: 1.45; color: var(--dsw-alias-label-secondary); }
.dswt-fields { display: grid; grid-template-columns: repeat(auto-fit, minmax(168px, 1fr)); gap: 8px 14px; }
.dswt-field { display: flex; align-items: center; gap: 8px; min-width: 0; font-size: 12px; color: var(--dsw-alias-label-primary); }
.dswt-field-name { flex: none; width: 44px; }
.dswt-field-hint { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--dsw-alias-label-secondary); }
.dswt-swatch-input { flex: none; width: 30px; height: 24px; padding: 0; border: 1px solid var(--dsw-alias-border-l2); border-radius: 6px; background: transparent; cursor: pointer; }
.dswt-swatch-input::-webkit-color-swatch-wrapper { padding: 2px; }
.dswt-swatch-input::-webkit-color-swatch { border: none; border-radius: 4px; }
.dswt-custom-demo { display: flex; flex-direction: column; gap: 8px; padding: 10px 12px; border-radius: 10px; border: 1px solid var(--dsw-alias-border-l1); }
.dswt-custom-demo-title { font-size: 12px; font-weight: 600; }
.dswt-custom-demo-body { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; font-size: 12px; }
.dswt-custom-demo-chip { padding: 3px 9px; border-radius: 7px; }
.dswt-custom-demo-accent { padding: 3px 9px; border-radius: 999px; }
.dswt-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.dswt-action { padding: 5px 11px; border-radius: 8px; border: 1px solid var(--dsw-alias-border-l2); background: transparent; color: var(--dsw-alias-label-primary); cursor: pointer; font-size: 12px; }
.dswt-action:hover:not(:disabled) { background: var(--dsw-alias-interactive-bg-hover); }
.dswt-action:disabled { cursor: default; opacity: 0.55; }
.dswt-action-primary { border-color: var(--dsw-theme-selected-accent); color: var(--dsw-theme-selected-accent); }
.dswt-status { font-size: 12px; color: var(--dsw-alias-label-secondary); }
.dswt-status[data-tone='error'] { color: var(--dsw-alias-state-error-primary); }
`

/* ── switcher UI data ── */

const ROW_CARDS = [
  { id: 'nexus', name: 'NEXUS', preview: '/dsh-theme-triptych/nexus.jpg', dots: ['#00f0ff', '#ff2d95'] },
  { id: 'comiket', name: 'COMIKET', preview: '/dsh-theme-triptych/comiket.jpg', dots: ['#ff6b2b', '#3b9eff'] },
  { id: 'ironcore', name: 'IRONCORE', preview: '/dsh-theme-triptych/ironcore.jpg', dots: ['#f0a030', '#4ecdc4'] },
]

/* ── components (React.createElement only; React is injected by the wrapper) ── */

/** Inline editor for the user's persisted custom palette. */
function CustomPaletteEditor(props) {
  const [draft, setDraft] = React.useState(() => ({ ...props.palette }))
  const [busy, setBusy] = React.useState(false)
  const [status, setStatus] = React.useState({ text: '', tone: '' })

  const updateField = (key, value) => {
    setDraft((previous) => ({ ...previous, [key]: value }))
    setStatus({ text: '', tone: '' })
  }

  const apply = () => {
    if (busy) return
    setBusy(true)
    setStatus({ text: '正在保存…', tone: '' })
    Promise.resolve(props.applyPalette(draft)).then((accepted) => {
      setBusy(false)
      setStatus(accepted
        ? { text: '已保存并应用', tone: '' }
        : { text: '保存失败，请重试', tone: 'error' })
    }, () => {
      setBusy(false)
      setStatus({ text: '保存失败，请重试', tone: 'error' })
    })
  }

  const reset = () => {
    setDraft({ ...CUSTOM_DEFAULTS })
    setStatus({ text: '已填入默认配色，点击“应用配色”保存', tone: '' })
  }

  const fields = PALETTE_FIELDS.map(([key, label, hint]) => React.createElement('label', {
    key, className: 'dswt-field',
  },
    React.createElement('span', { className: 'dswt-field-name' }, label),
    React.createElement('input', {
      type: 'color', className: 'dswt-swatch-input', value: draft[key],
      'aria-label': label, onChange: (event) => updateField(key, event.target.value),
    }),
    React.createElement('span', { className: 'dswt-field-hint' }, hint + ' · ' + draft[key]),
  ))

  const demo = React.createElement('div', {
    className: 'dswt-custom-demo',
    style: { background: draft.background, color: draft.text, borderColor: draft.primary },
  },
    React.createElement('div', { className: 'dswt-custom-demo-title', style: { color: draft.primary } }, '示例预览 / Preview'),
    React.createElement('div', { className: 'dswt-custom-demo-body' },
      React.createElement('span', { className: 'dswt-custom-demo-chip', style: { background: draft.surface, color: draft.text } }, 'Aa 正文文字'),
      React.createElement('span', { className: 'dswt-custom-demo-accent', style: { background: draft.primary, color: readableOn(draft.primary) } }, '主色'),
      React.createElement('span', { className: 'dswt-custom-demo-accent', style: { background: draft.secondary, color: readableOn(draft.secondary) } }, '次色'),
    ),
  )

  return React.createElement('div', { className: 'dswt-editor', role: 'group', 'aria-label': '自定义配色' },
    React.createElement('div', { className: 'dswt-editor-head' },
      React.createElement('div', { className: 'dswt-editor-title' }, '自定义配色 / Custom palette'),
      React.createElement('div', { className: 'dswt-editor-hint' }, '调整颜色后点击“应用配色”。配色会和所选主题一起持久保存，刷新或重启后仍然生效。自定义配色使用纯色背景，不使用壁纸。'),
    ),
    React.createElement('div', { className: 'dswt-fields' }, fields),
    demo,
    React.createElement('div', { className: 'dswt-actions' },
      React.createElement('button', {
        type: 'button', className: 'dswt-action dswt-action-primary',
        disabled: busy, onClick: apply,
      }, busy ? '保存中…' : '应用配色'),
      React.createElement('button', {
        type: 'button', className: 'dswt-action', disabled: busy, onClick: reset,
      }, '恢复默认配色'),
      status.text
        ? React.createElement('span', {
          className: 'dswt-status', role: 'status', 'aria-live': 'polite',
          'data-tone': status.tone || undefined,
        }, status.text)
        : null,
    ),
  )
}

function ThemeRow(props) {
  const [view, setView] = React.useState(props.snapshot())
  React.useEffect(() => props.subscribe(setView), [])
  const pref = view.preference
  const palette = view.palette
  const isOurs = isTriptychTheme(pref)
  const customPreview = {
    backgroundImage: 'linear-gradient(135deg, ' + palette.background + ' 0%, ' + palette.surface + ' 55%, ' + palette.primary + ' 100%)',
  }

  return React.createElement('div', { className: 'dswt-row' },
    React.createElement('div', { className: 'dswt-title' }, '外观主题 / Theme'),
    React.createElement('div', { className: 'dswt-cards' },
      ROW_CARDS.map((card) => React.createElement('button', {
        key: card.id, type: 'button', className: 'dswt-card',
        'data-active': pref === card.id || undefined,
        'aria-pressed': pref === card.id,
        onClick: () => props.setTheme(card.id),
      },
        React.createElement('div', { className: 'dswt-preview', style: { backgroundImage: "url('" + card.preview + "')" } },
          React.createElement('div', { className: 'dswt-dots' },
            card.dots.map((d) => React.createElement('span', { key: d, className: 'dswt-dot', style: { background: d } })),
          ),
        ),
        React.createElement('div', { className: 'dswt-name' }, card.name),
      )),
      React.createElement('button', {
        type: 'button', className: 'dswt-card dswt-custom-card',
        'data-active': pref === 'custom' || undefined,
        'aria-pressed': pref === 'custom',
        onClick: () => props.setTheme('custom'),
      },
        React.createElement('div', { className: 'dswt-preview', style: customPreview },
          React.createElement('div', { className: 'dswt-dots' },
            React.createElement('span', { className: 'dswt-dot', style: { background: palette.primary } }),
            React.createElement('span', { className: 'dswt-dot', style: { background: palette.secondary } }),
          ),
        ),
        React.createElement('div', { className: 'dswt-name' }, '自定义配色'),
      ),
      React.createElement('button', {
        type: 'button', className: 'dswt-card dswt-system',
        'data-active': !isOurs || undefined,
        'aria-pressed': !isOurs,
        onClick: () => props.setTheme('system'),
      },
        React.createElement('div', { className: 'dswt-preview' },
          React.createElement('span', { className: 'dswt-system-mark' }, '◐'),
        ),
        React.createElement('div', { className: 'dswt-name' }, '默认 System'),
      ),
    ),
    pref === 'custom'
      ? React.createElement(CustomPaletteEditor, { palette, applyPalette: props.applyPalette })
      : null,
  )
}

/* ── plugin face (the wrapper assigns exports.apply / exports.inject) ── */

/** Hard service dependencies: theme registry, slot system, and shared config forms. */
const inject = ['theme', 'slots', 'configForms']

/** Source id of the token-override layer consumed by ThemeRuntime.overrideTokens. */
const OVERRIDE_SOURCE = 'dsh-theme-triptych'

/** One theme definition for a persisted choice (undefined for `auto`). */
function themeDefFor(choice, palette) {
  if (choice === 'custom') return buildCustomThemeDef(palette)
  const spec = THEME_SPECS.find((candidate) => candidate.id === choice)
  return spec === undefined ? undefined : buildThemeDef(spec)
}

/** ThemeRuntime.overrideTokens wants a value for both color schemes per token. */
function overrideTokensOf(definition) {
  const tokens = {}
  for (const [name, value] of Object.entries(definition.tokens)) {
    tokens[name] = { light: value, dark: value }
  }
  return tokens
}

function apply(ctx, config) {
  const theme = ctx.theme
  const slots = ctx.slots
  const settings = config || {}
  const form = ctx.configForms.get('dsh-theme-triptych')

  let palette = paletteFrom(settings.customPalette && settings.customPalette.get && settings.customPalette.get())
  const storedChoice = settings.preference && settings.preference.get && settings.preference.get()
  let choice = PREFERENCE_VALUES.indexOf(storedChoice) !== -1 ? storedChoice : 'auto'
  let basePreference = theme.getTheme().preference
  let disposeOverride = null
  let internal = false

  // 1. Wallpaper rule + switcher styles, fiber-owned. NOTE: ctx.effect(execute)
  //    runs `execute` immediately and treats its RETURN as the unload cleanup —
  //    `() => { style.remove() }` would remove the styles right away, so the
  //    body returns a cleanup function instead.
  const style = document.createElement('style')
  style.textContent = WALLPAPER_CSS + '\n' + UI_CSS
  document.head.appendChild(style)
  ctx.effect(() => () => { style.remove() })

  // 2. Our themes layer their alias tokens over DSH's own light/dark palette
  //    with ThemeRuntime.overrideTokens, so the plugin never depends on a
  //    third-party preference id that DSH's ThemeRuntime cannot persist.
  //    `choice` is our persisted selection (`auto` means the built-in look).
  const listeners = new Set()
  const notify = () => {
    const snapshot = { preference: choice, palette }
    for (const fn of Array.from(listeners)) fn(snapshot)
  }

  function clearOverride() {
    if (disposeOverride) {
      const dispose = disposeOverride
      disposeOverride = null
      dispose()
    }
  }

  /** Apply the persisted theme choice over DSH's built-in light/dark base theme. */
  function applyChoice() {
    internal = true
    try {
      clearOverride()
      const definition = themeDefFor(choice, palette)
      if (definition !== undefined) {
        disposeOverride = theme.overrideTokens(OVERRIDE_SOURCE, overrideTokensOf(definition))
        if (theme.getTheme().preference !== definition.colorScheme) theme.setTheme(definition.colorScheme)
      }
    } finally {
      internal = false
    }
    basePreference = theme.getTheme().preference
    notify()
  }

  function persistChoice(next) {
    const saved = settings.preference && settings.preference.get && settings.preference.get()
    if (saved === next) return
    void form.set('preference', next).catch(() => {})
  }

  const offTheme = ctx.on('theme/change', (snapshot) => {
    const next = snapshot.preference
    if (internal) {
      basePreference = next
      return
    }
    if (next === basePreference) return
    basePreference = next
    if (isTriptychTheme(choice)) {
      // The user picked a built-in appearance while one of our themes was
      // active. Drop our override and stop claiming a theme; DSH's own saved
      // light/dark/system choice is the visible appearance again.
      internal = true
      try {
        clearOverride()
      } finally {
        internal = false
      }
      choice = 'auto'
      notify()
      persistChoice('auto')
    }
  })
  ctx.effect(() => offTheme)
  ctx.effect(() => () => { clearOverride() })

  function adoptChoice() {
    const next = settings.preference && settings.preference.get && settings.preference.get()
    const normalized = PREFERENCE_VALUES.indexOf(next) !== -1 ? next : 'auto'
    if (normalized === choice) return
    choice = normalized
    applyChoice()
  }

  if (settings.preference && settings.preference.subscribe) {
    const offPreference = settings.preference.subscribe(adoptChoice)
    ctx.effect(() => offPreference)
  }
  if (settings.customPalette && settings.customPalette.subscribe) {
    const offPalette = settings.customPalette.subscribe(() => {
      const next = paletteFrom(settings.customPalette.get())
      if (samePalette(palette, next)) return
      palette = next
      if (choice === 'custom') applyChoice()
      else notify()
    })
    ctx.effect(() => offPalette)
  }

  // Apply the persisted selection after the services and listeners are ready.
  if (isTriptychTheme(choice)) applyChoice()

  async function applyPalette(draft) {
    const next = paletteFrom(draft)
    try {
      return await form.set('customPalette', next)
    } catch (_error) {
      return false
    }
  }

  function setThemeFromUi(id) {
    if (id === 'system') {
      internal = true
      try {
        clearOverride()
        if (theme.getTheme().preference !== 'system') theme.setTheme('system')
      } finally {
        internal = false
      }
      basePreference = theme.getTheme().preference
      choice = 'auto'
      notify()
      persistChoice('auto')
      return
    }
    if (!isTriptychTheme(id)) return
    if (choice !== id) {
      choice = id
      applyChoice()
      persistChoice(id)
    }
  }

  const face = () => ({
    subscribe: (fn) => { listeners.add(fn); return () => { listeners.delete(fn) } },
    snapshot: () => ({ preference: choice, palette }),
    setTheme: setThemeFromUi,
    applyPalette,
  })

  // 3. The single additive entry point: Settings → General → 外观主题 / Theme.
  //    The sidebar stays untouched; the plugin adds nothing beside it.
  slots.inject('settings.general.item', () => slots.register(
    { name: 'settings.general.item', id: 'dsh-theme-triptych-appearance', order: 11, inject: face },
    ThemeRow,
  ))
}

    exports.apply = apply;
    exports.inject = inject;
    return module.exports;
  }
});
