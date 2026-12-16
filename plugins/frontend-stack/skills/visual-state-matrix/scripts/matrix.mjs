#!/usr/bin/env node
// Visual state matrix: shoot a page that shows every state, in every cell of
// theme x viewport x orientation x font scale, and list what overflows.
//
//   node matrix.mjs <url | file.html> [--routes /,/other] [--storybook <base-url>] [--filter <text>]
//        [--out <dir>] [--name <prefix>] [--viewports phone,tablet,desktop] [--orientations portrait,landscape]
//        [--themes light,dark] [--scales 1,1.5,2] [--theme-attr data-mode[=light:dark]] [--theme-class dark]
//        [--state-attr data-matrix-state] [--state-root <css>] [--wait <ms>] [--idle-timeout <ms>] [--dpr 1] [--strict] [--check]
//
// Writes one PNG per route and cell plus report.json (per cell: root font size, theme applied, and the states whose
// content is wider than their box or sits outside the viewport). --strict exits 1 when any cell has a problem.
// --check only tests that a browser engine and Chrome are found. Needs playwright-core or playwright (project,
// global, or MATRIX_PLAYWRIGHT=<dir holding node_modules>) and Chrome (CHROME_PATH or the usual places).
import { mkdirSync, mkdtempSync, existsSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import {
  cellsFromOptions, groupByLaunch, cellFileName, fontPrefs, parseThemeSpec, applyTheme, themeCheck, hasErrorOverlay, resolveRoute, storyRoutes, parseList,
} from './matrix-plan.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const argv = process.argv.slice(2);
const flag = (k, d) => { const i = argv.indexOf(`--${k}`); return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : d; };
const has = (k) => argv.includes(`--${k}`);
const VALUED = new Set(['out', 'name', 'routes', 'storybook', 'filter', 'viewports', 'orientations', 'themes', 'scales', 'theme-attr', 'theme-class', 'state-attr', 'state-root', 'wait', 'idle-timeout', 'dpr'].map((k) => `--${k}`));
const target = argv.find((a, i) => !a.startsWith('--') && !VALUED.has(argv[i - 1]));
const fail = (msg, code = 1) => { console.error(`matrix: ${msg}`); process.exit(code); };

function loadEngine() {
  const roots = [process.env.MATRIX_PLAYWRIGHT, process.cwd(), HERE].filter(Boolean);
  try { roots.push(dirname(execSync('npm root -g', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim())); } catch { /* no npm */ }
  for (const root of roots) {
    for (const name of ['playwright-core', 'playwright']) {
      try { return createRequire(join(root, 'noop.js'))(name).chromium; } catch { /* try the next */ }
    }
  }
  return null;
}
function findChrome(chromium) {
  const known = [process.env.CHROME_PATH, '/usr/bin/google-chrome-stable', '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', 'C:/Program Files/Google/Chrome/Application/chrome.exe'];
  const found = known.find((p) => p && existsSync(p));
  if (found) return found;
  try { const own = chromium.executablePath(); if (own && existsSync(own)) return own; } catch { /* not installed */ }
  return null;
}

const chromium = loadEngine();
if (!chromium) fail('needs playwright-core or playwright (install it in the project, globally, or set MATRIX_PLAYWRIGHT=<dir holding node_modules>)');
const chrome = findChrome(chromium);
if (!chrome) fail('no Chrome or Chromium found; set CHROME_PATH');
if (has('check')) { console.log(`ok: playwright engine and ${chrome}`); process.exit(0); }
if (!target) fail('usage: node matrix.mjs <url | file.html> [options]; see the header of this file', 2);

// Runs in the page. Reports the root font size and, per state element, any element inside it whose content is wider
// than its box and not meant to scroll (clipped or spilling; an intended ellipsis shows up too, so judge it by eye) or that sits outside the viewport.
function probe(stateAttr, stateRootSelector, routeName) {
  const de = document.documentElement;
  const problems = [];
  let stateRoots = [...document.querySelectorAll(`[${stateAttr}]`)];
  const single = !stateRoots.length && stateRootSelector ? document.querySelector(stateRootSelector) : null;
  if (single) stateRoots = [single];
  if (!stateRoots.length) {
    const said = (document.body ? document.body.innerText : '').trim().replace(/\s+/g, ' ').slice(0, 160);
    problems.push({ state: '(page)', kind: 'no-states-found', detail: `no [${stateAttr}] element${stateRootSelector ? ` and no ${stateRootSelector}` : ''}; the page shows: "${said}"` });
  }
  const name = (el) => el.tagName.toLowerCase() + (el.classList.length ? `.${[...el.classList].slice(0, 2).join('.')}` : '');
  for (const root of stateRoots) {
    const state = root.getAttribute(stateAttr) || routeName;
    for (const el of [root, ...root.querySelectorAll('*')]) {
      // Not a defect: a box of 1px or less (visually hidden text) and a container that scrolls on purpose.
      const style = getComputedStyle(el);
      const scrolls = ['auto', 'scroll'].includes(style.overflowX);
      if (el.clientWidth > 2 && !scrolls && el.scrollWidth - el.clientWidth > 1) {
        problems.push({ state, kind: 'content-wider-than-box', detail: `${name(el)}: ${el.scrollWidth}px of content in ${el.clientWidth}px` });
      }
      // A fixed element does not widen the document, so the page scroll check never sees it leave the screen.
      if (el !== root && style.position === 'fixed') {
        const f = el.getBoundingClientRect();
        if (f.width > 2 && (f.right > de.clientWidth + 1 || f.left < -1)) problems.push({ state, kind: 'outside-viewport', detail: `${name(el)} (fixed) box ${Math.round(f.left)}..${Math.round(f.right)} in ${de.clientWidth}px` });
      }
    }
    const r = root.getBoundingClientRect();
    if (r.right > de.clientWidth + 1 || r.left < -1) problems.push({ state, kind: 'outside-viewport', detail: `box ${Math.round(r.left)}..${Math.round(r.right)} in ${de.clientWidth}px` });
  }
  if (de.scrollWidth - de.clientWidth > 1) problems.push({ state: '(page)', kind: 'horizontal-scroll', detail: `${de.scrollWidth}px in ${de.clientWidth}px` });
  return { rootFontPx: parseFloat(getComputedStyle(de).fontSize), statesFound: stateRoots.length, problems };
}

const isUrl = /^https?:\/\//i.test(target) || has('storybook');
const urlFor = (route) => (isUrl ? resolveRoute(has('storybook') ? flag('storybook', target) : target, route, has('storybook')) : pathToFileURL(resolve(target)).href);
async function resolveRoutes() {
  if (has('storybook')) {
    const base = flag('storybook', '');
    for (const file of ['index.json', 'stories.json']) {
      const res = await fetch(new URL(file, base.endsWith('/') ? base : `${base}/`)).catch(() => null);
      if (res && res.ok) return storyRoutes(await res.json(), flag('filter', ''));
    }
    fail(`no index.json or stories.json at ${base}`);
  }
  return isUrl ? parseList(flag('routes', '/'), String, ['/']) : ['/'];
}

// A route's name for a one-state page: the Storybook story id when there is one, else the route.
const routeName = (route) => new URL(route, 'http://x').searchParams.get('id') || route.replace(/^\//, '') || 'home';
const out = resolve(flag('out', 'state-matrix'));
const prefix = flag('name', 'state').replace(/[^\w.-]+/g, '-');
const stateAttr = flag('state-attr', 'data-matrix-state');
const stateRoot = flag('state-root', has('storybook') ? '#storybook-root' : '');
const wait = Number(flag('wait', '400'));
const idleTimeout = Number(flag('idle-timeout', '8000'));
if (!Number.isFinite(idleTimeout) || idleTimeout < 0) fail(`invalid --idle-timeout: received "${flag('idle-timeout', '')}", expected a number of milliseconds (0 skips the wait)`, 2);
const dpr = Number(flag('dpr', '1'));
const spec = parseThemeSpec({ themeAttr: flag('theme-attr', ''), themeClass: flag('theme-class', '') });
let cells;
try {
  cells = cellsFromOptions({
    viewports: flag('viewports', ''), orientations: flag('orientations', ''), themes: flag('themes', ''), scales: flag('scales', ''),
  });
} catch (e) { fail(e.message, 2); }
const routes = await resolveRoutes();
if (!routes.length) fail('no routes to shoot');
mkdirSync(out, { recursive: true });

const report = { target, chrome, cells: [] };
for (const group of groupByLaunch(cells)) {
  const profile = mkdtempSync(join(tmpdir(), 'matrix-profile-'));
  mkdirSync(join(profile, 'Default'), { recursive: true });
  writeFileSync(join(profile, 'Default', 'Preferences'), JSON.stringify(fontPrefs(group.fontScale)));
  const first = group.cells[0];
  const context = await chromium.launchPersistentContext(profile, {
    executablePath: chrome, headless: true, viewport: { width: first.width, height: first.height },
    isMobile: first.mobile, hasTouch: first.mobile, deviceScaleFactor: dpr,
  });
  try {
    const page = context.pages()[0] || await context.newPage();
    let pageErrors = [];
    let consoleErrors = [];
    page.on('pageerror', (e) => pageErrors.push(String(e.message || e).slice(0, 200)));
    page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text().slice(0, 200)); });
    for (const route of routes) {
      for (const cell of group.cells) {
        pageErrors = [];
        consoleErrors = [];
        await page.emulateMedia({ colorScheme: cell.theme });
        // Wait for load, then give the network a bounded time to go quiet: a long poll or stream never will.
        await page.goto(urlFor(route), { waitUntil: 'load', timeout: 45000 });
        // Playwright reads timeout 0 as no limit, so 0 has to skip the wait, not pass through.
        if (idleTimeout > 0) await page.waitForLoadState('networkidle', { timeout: idleTimeout }).catch(() => {});
        await page.evaluate(`(${applyTheme})(document.documentElement, ${JSON.stringify(cell.theme)}, ${JSON.stringify(spec)})`);
        await page.evaluate(() => document.fonts && document.fonts.ready);
        await page.waitForTimeout(wait);
        const file = cellFileName(prefix, route, cell);
        await page.screenshot({ path: join(out, file), fullPage: true });
        const theme = await page.evaluate(`(${themeCheck})(document.documentElement, ${JSON.stringify(cell.theme)}, ${JSON.stringify(spec)})`);
        const { rootFontPx, statesFound, problems } = await page.evaluate(`(${probe})(${JSON.stringify(stateAttr)}, ${JSON.stringify(stateRoot)}, ${JSON.stringify(routeName(route))})`);
        for (const detail of pageErrors.slice(0, 3)) problems.push({ state: '(page)', kind: 'page-error', detail });
        const overlay = await page.evaluate(`(${hasErrorOverlay})(document)`);
        if (!theme.ok) problems.push({ state: '(page)', kind: 'theme-not-applied', detail: `after ${wait} ms the page no longer has ${theme.applied}; the app puts its own theme back` });
        if (overlay) problems.push({ state: '(page)', kind: 'error-overlay', detail: 'the dev server shows its error overlay' });
        report.cells.push({ id: cell.id, route, file, viewport: { width: cell.width, height: cell.height }, fontScale: cell.fontScale, theme: cell.theme, themeRequested: cell.theme, themeApplied: theme.applied, rootFontPx, statesFound, problems, consoleErrors: consoleErrors.slice(0, 5) });
      }
    }
  } finally { await context.close(); rmSync(profile, { recursive: true, force: true }); }
}

writeFileSync(join(out, 'report.json'), `${JSON.stringify(report, null, 2)}\n`);
const bad = report.cells.filter((c) => c.problems.length);
for (const c of bad) for (const p of c.problems) console.log(`PROBLEM ${c.id} ${c.route}  ${p.state}: ${p.kind} (${p.detail})  ${c.file}`);
console.log(`${report.cells.length} screenshots in ${out}; ${bad.length} cells with problems. Open each PNG: the probe finds overflow, not ugliness.`);
if (has('strict') && bad.length) process.exit(1);
