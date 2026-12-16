import { createHash } from 'node:crypto';
// Pure planning for matrix.mjs: which cells to shoot, how to name them, how to switch the theme.
// No browser here, so the node tests run anywhere.

// Portrait sizes. Landscape swaps them. Desktop is landscape by nature.
export const VIEWPORTS = {
  phone: { width: 390, height: 844, mobile: true },
  tablet: { width: 834, height: 1194, mobile: true },
  desktop: { width: 1440, height: 900, mobile: false },
};
export const THEMES = ['light', 'dark'];
export const SCALE_RANGE = [0.5, 3];
const BASE_FONT_PX = 16;

export function parseList(text, convert = String, fallback = []) {
  if (text === undefined || text === null || text === '') return fallback;
  return String(text).split(',').map((s) => s.trim()).filter(Boolean).map(convert);
}

// Raw CLI strings in, cells out; an empty string keeps the default for that axis.
export function cellsFromOptions({ viewports = '', orientations = '', themes = '', scales = '' }) {
  const list = (text, convert) => { const items = parseList(text, convert, null); return items === null ? undefined : items; };
  return planCells({
    viewports: list(viewports, String), orientations: list(orientations, String), themes: list(themes, String), scales: list(scales, Number),
  });
}

const scaleLabel = (scale) => `x${scale}`;

function check(values, allowed, what) {
  for (const v of values) {
    if (!allowed.includes(v)) throw new Error(`invalid ${what}: received ${JSON.stringify(v)}, expected one of ${allowed.join(', ')}`);
  }
}

export function planCells({
  viewports = Object.keys(VIEWPORTS), orientations = ['portrait', 'landscape'], themes = THEMES, scales = [1, 1.5, 2],
}) {
  check(viewports, Object.keys(VIEWPORTS), 'viewport');
  check(orientations, ['portrait', 'landscape'], 'orientation');
  check(themes, THEMES, 'theme');
  for (const s of scales) {
    if (!(s >= SCALE_RANGE[0] && s <= SCALE_RANGE[1])) throw new Error(`invalid font scale: received ${s}, expected a number between ${SCALE_RANGE[0]} and ${SCALE_RANGE[1]}`);
  }
  const cells = [];
  for (const viewport of viewports) {
    const base = VIEWPORTS[viewport];
    for (const orientation of orientations) {
      if (!base.mobile && orientation === 'portrait') continue;
      const swap = base.mobile && orientation === 'landscape';
      for (const theme of themes) {
        for (const fontScale of scales) {
          cells.push({
            id: `${viewport}-${orientation}-${theme}-${scaleLabel(fontScale)}`,
            viewport, orientation, theme, fontScale, mobile: base.mobile,
            width: swap ? base.height : base.width, height: swap ? base.width : base.height,
          });
        }
      }
    }
  }
  return cells;
}

// The font scale is a browser profile preference, so one browser launch serves every theme of one
// (font scale, viewport, orientation).
export function groupByLaunch(cells) {
  const groups = new Map();
  for (const cell of cells) {
    const key = `${cell.fontScale}|${cell.viewport}|${cell.orientation}`;
    if (!groups.has(key)) groups.set(key, { fontScale: cell.fontScale, viewport: cell.viewport, orientation: cell.orientation, cells: [] });
    groups.get(key).cells.push(cell);
  }
  return [...groups.values()];
}

// Chrome has no scale API that works (Emulation.setEmulatedOSTextScale is accepted and changes nothing).
// The browser's own "default font size" setting does scale rem and em text, like a user who raised it.
export function fontPrefs(scale) {
  return { webkit: { webprefs: { default_font_size: Math.round(BASE_FONT_PX * scale), default_fixed_font_size: 13 } } };
}

// The hash keeps routes that share a slug (/users/new and /users-new) from overwriting each other's photos; the slug is
// capped so a long query string cannot push the name past a filesystem's 255-byte limit.
export function cellFileName(prefix, route, cell) {
  const slug = route === '/' ? 'home' : route.replace(/^\//, '').replace(/[^\w]+/g, '-').replace(/^-|-$/g, '').slice(0, 60).replace(/-$/, '');
  const hash = createHash('sha1').update(route).digest('hex').slice(0, 6);
  return `${prefix}-${slug}-${hash}--${cell.id}.png`;
}

export function parseThemeSpec({ themeAttr, themeClass }) {
  let attr = null;
  if (themeAttr) {
    const [name, values] = String(themeAttr).split('=');
    let [light, dark] = ['light', 'dark'];
    if (values !== undefined) {
      const pair = values.split(':');
      if (pair.length !== 2 || !pair[0] || !pair[1]) throw new Error(`invalid --theme-attr: received "${themeAttr}", expected name or name=light:dark`);
      [light, dark] = pair;
    }
    attr = { name, light, dark };
  }
  return { attr, className: themeClass || null };
}

// Runs inside the page (page.evaluate), so it must not close over anything.
export function applyTheme(root, theme, spec) {
  if (spec.attr) root.setAttribute(spec.attr.name, spec.attr[theme]);
  if (spec.className) {
    if (theme === 'dark') root.classList.add(spec.className);
    else root.classList.remove(spec.className);
  }
}

// Storybook routes are relative so they keep the base path of a Storybook hosted below an origin path.
export function storyRoutes(index, filter = '') {
  const source = index.entries || index.stories;
  if (!source) throw new Error(`invalid Storybook index: received keys [${Object.keys(index).join(', ')}], expected entries or stories`);
  const needle = filter.toLowerCase();
  return Object.values(source)
    .filter((e) => (e.type || 'story') === 'story')
    .filter((e) => !needle || `${e.id} ${e.title || e.kind || ''}`.toLowerCase().includes(needle))
    .map((e) => `iframe.html?id=${e.id}&viewMode=story`);
}

export function resolveRoute(base, route, relativeToBase) {
  const root = relativeToBase && !base.endsWith('/') ? `${base}/` : base;
  return new URL(route, root).href;
}

// Runs inside the page, after the wait, so it sees what the app did with the switch. It reports how the theme was
// applied and whether the page still has it; with no switch the only thing applied is the browser's color scheme.
export function themeCheck(root, theme, spec) {
  const parts = [];
  let ok = true;
  if (spec.attr) {
    parts.push(`attribute ${spec.attr.name}=${spec.attr[theme]}`);
    ok = ok && root.getAttribute(spec.attr.name) === spec.attr[theme];
  }
  if (spec.className) {
    parts.push(`class ${spec.className}`);
    ok = ok && root.classList.contains(spec.className) === (theme === 'dark');
  }
  return { applied: parts.length ? parts.join(' + ') : 'prefers-color-scheme only (the app may ignore it)', ok };
}

// Runs inside the page. <nextjs-portal> stays in the DOM of a healthy Next.js dev page (dev indicator), so only a
// dialog or toast inside its shadow root counts as an error overlay.
export function hasErrorOverlay(doc) {
  if (doc.querySelector('vite-error-overlay, #webpack-dev-server-client-overlay')) return true;
  const portal = doc.querySelector('nextjs-portal');
  return Boolean(portal && portal.shadowRoot && portal.shadowRoot.querySelector('[data-nextjs-dialog-overlay], [data-nextjs-dialog], [data-nextjs-toast]'));
}
