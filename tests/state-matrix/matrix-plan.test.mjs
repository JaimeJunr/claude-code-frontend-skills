import test from 'node:test';
import assert from 'node:assert/strict';
import {
  VIEWPORTS, planCells, groupByLaunch, cellFileName, fontPrefs, parseThemeSpec, applyTheme, storyRoutes, parseList, cellsFromOptions,
} from '../../plugins/frontend-stack/skills/visual-state-matrix/scripts/matrix-plan.mjs';

test('default matrix: 2 themes x 3 scales x (phone+tablet in 2 orientations, desktop in 1)', () => {
  const cells = planCells({});
  assert.equal(cells.length, 2 * 3 * (2 + 2 + 1));
  assert.equal(new Set(cells.map((c) => c.id)).size, cells.length, 'ids are unique');
});

test('landscape swaps width and height; desktop has no portrait cell', () => {
  const cells = planCells({ themes: ['light'], scales: [1] });
  const phoneL = cells.find((c) => c.viewport === 'phone' && c.orientation === 'landscape');
  assert.deepEqual([phoneL.width, phoneL.height], [VIEWPORTS.phone.height, VIEWPORTS.phone.width]);
  assert.equal(phoneL.mobile, true);
  const desk = cells.filter((c) => c.viewport === 'desktop');
  assert.equal(desk.length, 1);
  assert.equal(desk[0].orientation, 'landscape');
  assert.equal(desk[0].mobile, false);
});

test('orientations option restricts the matrix', () => {
  const cells = planCells({ orientations: ['portrait'], themes: ['dark'], scales: [1] });
  assert.deepEqual(cells.map((c) => c.id), ['phone-portrait-dark-x1', 'tablet-portrait-dark-x1']);
});

test('unknown viewport, theme or scale fails with received value and expected', () => {
  assert.throws(() => planCells({ viewports: ['watch'] }), /received "watch".*phone, tablet, desktop/);
  assert.throws(() => planCells({ themes: ['sepia'] }), /received "sepia".*light, dark/);
  assert.throws(() => planCells({ scales: [0] }), /received 0.*between 0.5 and 3/);
});

test('groupByLaunch: one browser launch per font scale (a profile preference) and viewport/orientation', () => {
  const groups = groupByLaunch(planCells({}));
  assert.equal(groups.length, 3 * 5);
  for (const g of groups) {
    assert.equal(new Set(g.cells.map((c) => c.fontScale)).size, 1);
    assert.deepEqual(g.cells.map((c) => c.theme).sort(), ['dark', 'light']);
  }
});

test('fontPrefs scales the browser default font size from 16px', () => {
  assert.equal(fontPrefs(1).webkit.webprefs.default_font_size, 16);
  assert.equal(fontPrefs(1.5).webkit.webprefs.default_font_size, 24);
  assert.equal(fontPrefs(2).webkit.webprefs.default_font_size, 32);
});

test('cellFileName is stable and filesystem safe', () => {
  const [cell] = planCells({ themes: ['dark'], scales: [1.5], viewports: ['phone'], orientations: ['landscape'] });
  assert.equal(cellFileName('login', '/iframe.html?id=a/b&viewMode=story', cell), 'login-iframe-html-id-a-b-viewMode-story--phone-landscape-dark-x1.5.png');
  assert.equal(cellFileName('login', '/', cell), 'login-home--phone-landscape-dark-x1.5.png');
});

test('parseThemeSpec reads class and attribute switches', () => {
  assert.deepEqual(parseThemeSpec({}), { attr: null, className: null });
  assert.deepEqual(parseThemeSpec({ themeAttr: 'data-mode' }), { attr: { name: 'data-mode', light: 'light', dark: 'dark' }, className: null });
  assert.deepEqual(parseThemeSpec({ themeAttr: 'data-theme=day:night' }), { attr: { name: 'data-theme', light: 'day', dark: 'night' }, className: null });
  assert.deepEqual(parseThemeSpec({ themeClass: 'dark' }), { attr: null, className: 'dark' });
  assert.throws(() => parseThemeSpec({ themeAttr: 'data-theme=day' }), /received "data-theme=day".*name=light:dark/);
});

function fakeRoot() {
  const attrs = new Map(); const classes = new Set();
  return {
    attrs, classes,
    setAttribute: (k, v) => attrs.set(k, v),
    classList: { add: (c) => classes.add(c), remove: (c) => classes.delete(c) },
  };
}

test('applyTheme sets data-mode on dark and flips it back on light', () => {
  const root = fakeRoot(); const spec = parseThemeSpec({ themeAttr: 'data-mode' });
  applyTheme(root, 'dark', spec); assert.equal(root.attrs.get('data-mode'), 'dark');
  applyTheme(root, 'light', spec); assert.equal(root.attrs.get('data-mode'), 'light');
});

test('applyTheme toggles the dark class', () => {
  const root = fakeRoot(); const spec = parseThemeSpec({ themeClass: 'dark' });
  applyTheme(root, 'dark', spec); assert.ok(root.classes.has('dark'));
  applyTheme(root, 'light', spec); assert.ok(!root.classes.has('dark'));
});

test('storyRoutes reads a Storybook index.json (entries) and skips docs', () => {
  const index = { v: 5, entries: {
    'button--primary': { type: 'story', id: 'button--primary', title: 'Button', name: 'Primary' },
    'button--docs': { type: 'docs', id: 'button--docs', title: 'Button', name: 'Docs' },
    'form--error': { type: 'story', id: 'form--error', title: 'Form', name: 'Error' },
  } };
  assert.deepEqual(storyRoutes(index), ['/iframe.html?id=button--primary&viewMode=story', '/iframe.html?id=form--error&viewMode=story']);
  assert.deepEqual(storyRoutes(index, 'form'), ['/iframe.html?id=form--error&viewMode=story']);
});

test('storyRoutes reads the older stories.json shape', () => {
  const old = { v: 3, stories: { 'a--b': { id: 'a--b', kind: 'A', name: 'B' } } };
  assert.deepEqual(storyRoutes(old), ['/iframe.html?id=a--b&viewMode=story']);
});

test('storyRoutes fails on an unknown shape, naming what it got', () => {
  assert.throws(() => storyRoutes({ foo: 1 }), /received keys \[foo\].*entries or stories/);
});

test('parseList splits, trims and converts numbers', () => {
  assert.deepEqual(parseList('1, 1.5,2', Number), [1, 1.5, 2]);
  assert.deepEqual(parseList('', String, ['x']), ['x']);
});

test('cellsFromOptions: no flags means the full default matrix, flags narrow one axis', () => {
  assert.equal(cellsFromOptions({}).length, 30);
  assert.equal(cellsFromOptions({ viewports: '', scales: '' }).length, 30);
  assert.equal(cellsFromOptions({ scales: '1,2' }).length, 20);
  assert.deepEqual(cellsFromOptions({ viewports: 'desktop', themes: 'dark', scales: '1' }).map((c) => c.id), ['desktop-landscape-dark-x1']);
});
