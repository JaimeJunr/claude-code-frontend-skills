// Needs playwright-core (or playwright) and a Chrome: skipped when either is missing.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, execFile } from 'node:child_process';
import { createServer } from 'node:http';
import { writeFileSync } from 'node:fs';
import { promisify } from 'node:util';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const CLI = join(HERE, '../../plugins/frontend-stack/skills/visual-state-matrix/scripts/matrix.mjs');
const FIXTURE = join(HERE, 'fixtures/showcase.html');

let skip = false;
try { execFileSync('node', [CLI, '--check'], { stdio: 'pipe' }); } catch (e) { skip = String(e.stderr || e.message).slice(0, 200); }

function run(args) {
  const out = mkdtempSync(join(tmpdir(), 'matrix-test-'));
  const stdout = execFileSync('node', [CLI, FIXTURE, '--out', out, '--name', 'fx', ...args], { encoding: 'utf8', timeout: 120000 });
  return { out, stdout, report: JSON.parse(readFileSync(join(out, 'report.json'), 'utf8')) };
}

test('shoots every cell, applies data-mode, scales the font and finds the clipped state', { skip }, () => {
  const { out, report } = run(['--viewports', 'phone', '--orientations', 'portrait,landscape', '--themes', 'light,dark', '--scales', '1,2', '--theme-attr', 'data-mode']);
  try {
    assert.equal(report.cells.length, 8);
    assert.equal(readdirSync(out).filter((f) => f.endsWith('.png')).length, 8);
    const at = (id) => report.cells.find((c) => c.id === id);
    assert.equal(at('phone-portrait-light-x1').rootFontPx, 16);
    assert.equal(at('phone-portrait-light-x2').rootFontPx, 32);
    assert.equal(at('phone-landscape-dark-x1').viewport.width, 844);
    const darkFile = readFileSync(join(out, at('phone-portrait-dark-x1').file));
    const lightFile = readFileSync(join(out, at('phone-portrait-light-x1').file));
    assert.notDeepEqual(darkFile, lightFile, 'data-mode must change the render');
    assert.equal(at('phone-portrait-dark-x1').themeRequested, 'dark');
    assert.equal(at('phone-portrait-dark-x1').themeApplied, 'attribute data-mode=dark');
    const problems = (id) => at(id).problems.map((p) => `${p.state}:${p.kind}`);
    assert.ok(problems('phone-portrait-light-x1').includes('long-text:content-wider-than-box'));
    assert.ok(!problems('phone-portrait-light-x1').some((p) => p.startsWith('fits:')));
    assert.ok(!problems('phone-portrait-light-x1').some((p) => p.startsWith('empty:')));
    assert.ok(!problems('phone-portrait-light-x1').some((p) => p.startsWith('scrolling-table:')), 'a scroll container is a decision, not a defect');
    assert.ok(!problems('phone-portrait-light-x1').some((p) => p.startsWith('hidden-label:')), 'visually hidden text is not clipped content');
  } finally { rmSync(out, { recursive: true, force: true }); }
});

test('--strict exits 1 when a problem is found', { skip }, () => {
  const out = mkdtempSync(join(tmpdir(), 'matrix-test-'));
  try {
    assert.throws(() => execFileSync('node', [CLI, FIXTURE, '--out', out, '--viewports', 'phone', '--orientations', 'portrait', '--themes', 'light', '--scales', '1', '--strict'], { stdio: 'pipe' }), (e) => e.status === 1);
    assert.ok(existsSync(join(out, 'report.json')));
  } finally { rmSync(out, { recursive: true, force: true }); }
});

function runOne(fixture) {
  const out = mkdtempSync(join(tmpdir(), 'matrix-test-'));
  execFileSync('node', [CLI, join(HERE, 'fixtures', fixture), '--out', out, '--viewports', 'phone', '--orientations', 'portrait', '--themes', 'light', '--scales', '1'], { encoding: 'utf8', timeout: 60000 });
  const report = JSON.parse(readFileSync(join(out, 'report.json'), 'utf8'));
  rmSync(out, { recursive: true, force: true });
  return report.cells[0];
}

test('a page with no state element is a problem, not a pass (an error overlay has none)', { skip }, () => {
  const cell = runOne('no-states.html');
  assert.equal(cell.statesFound, 0);
  const found = cell.problems.find((p) => p.kind === 'no-states-found');
  assert.ok(found, 'no-states-found expected');
  assert.match(found.detail, /Failed to resolve import/, 'shows what the page printed instead');
});

test('an uncaught error in the page is a problem', { skip }, () => {
  const cell = runOne('crash.html');
  assert.equal(cell.statesFound, 1);
  assert.ok(cell.problems.some((p) => p.kind === 'page-error' && /boom from the page/.test(p.detail)));
});

test('--state-root treats one element as the single state of a route (Storybook stories)', { skip }, () => {
  const out = mkdtempSync(join(tmpdir(), 'matrix-test-'));
  try {
    execFileSync('node', [CLI, join(HERE, 'fixtures/story.html'), '--out', out, '--viewports', 'phone', '--orientations', 'portrait', '--themes', 'light', '--scales', '1', '--state-root', '#storybook-root'], { encoding: 'utf8', timeout: 60000 });
    const cell = JSON.parse(readFileSync(join(out, 'report.json'), 'utf8')).cells[0];
    assert.equal(cell.statesFound, 1);
    assert.ok(!cell.problems.some((p) => p.kind === 'no-states-found'));
    assert.ok(cell.problems.some((p) => p.kind === 'content-wider-than-box' && p.state === 'home'));
  } finally { rmSync(out, { recursive: true, force: true }); }
});

const oneCell = (fixture, extra = []) => {
  const out = mkdtempSync(join(tmpdir(), 'matrix-test-'));
  execFileSync('node', [CLI, join(HERE, 'fixtures', fixture), '--out', out, '--viewports', 'phone', '--orientations', 'portrait', '--themes', 'dark', '--scales', '1', ...extra], { encoding: 'utf8', timeout: 60000 });
  const cell = JSON.parse(readFileSync(join(out, 'report.json'), 'utf8')).cells[0];
  rmSync(out, { recursive: true, force: true });
  return cell;
};

test('a healthy Next.js dev page (portal present, no error) is not an error overlay', { skip }, () => {
  const cell = oneCell('next-healthy.html');
  assert.ok(!cell.problems.some((p) => p.kind === 'error-overlay'), JSON.stringify(cell.problems));
});

test('a Next.js error dialog inside the portal is an error overlay', { skip }, () => {
  assert.ok(oneCell('next-error.html').problems.some((p) => p.kind === 'error-overlay'));
});

test('no theme switch: the report says prefers-color-scheme only instead of claiming dark was applied', { skip }, () => {
  const cell = oneCell('next-healthy.html');
  assert.equal(cell.themeRequested, 'dark');
  assert.match(cell.themeApplied, /prefers-color-scheme only/);
});

test('an app that undoes the theme switch is a problem, not a dark capture', { skip }, () => {
  const cell = oneCell('theme-fight.html', ['--theme-attr', 'data-mode']);
  assert.ok(cell.problems.some((p) => p.kind === 'theme-not-applied'), JSON.stringify(cell.problems));
});

test('a page with a request that never ends is still captured (no wait for permanent network idle)', { skip }, async () => {
  const hung = [];
  const server = createServer((req, res) => { hung.push(res); }); // a long poll: the answer never comes
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  const dir = mkdtempSync(join(tmpdir(), 'matrix-sse-'));
  const page = join(dir, 'sse.html');
  writeFileSync(page, `<!doctype html><meta charset="utf-8"><div data-matrix-state="ok"><p>live feed</p></div><script>fetch('http://127.0.0.1:${server.address().port}/poll', { mode: 'no-cors' }).catch(() => {});</script>`);
  try {
    const started = Date.now();
    await promisify(execFile)('node', [CLI, page, '--out', dir, '--viewports', 'phone', '--orientations', 'portrait', '--themes', 'light', '--scales', '1', '--idle-timeout', '500'], { timeout: 30000 });
    assert.ok(Date.now() - started < 25000, 'must not sit out the 45 s navigation timeout');
    assert.equal(JSON.parse(readFileSync(join(dir, 'report.json'), 'utf8')).cells.length, 1);
  } finally { hung.forEach((r) => r.destroy()); server.close(); rmSync(dir, { recursive: true, force: true }); }
});

test('a fixed-position child that leaves the screen is outside-viewport even when its state fits', { skip }, () => {
  const cell = oneCell('fixed-overflow.html');
  assert.ok(cell.problems.some((p) => p.kind === 'outside-viewport' && p.state === 'fixed-child'), JSON.stringify(cell.problems));
});

test('a fixed-position child inside the screen is not a problem', { skip }, () => {
  assert.deepEqual(oneCell('fixed-inside.html').problems, []);
});

test('--idle-timeout 0 skips the idle wait instead of waiting forever', { skip }, async () => {
  const hung = [];
  const server = createServer((req, res) => { hung.push(res); });
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  const dir = mkdtempSync(join(tmpdir(), 'matrix-zero-'));
  const page = join(dir, 'poll.html');
  writeFileSync(page, `<!doctype html><meta charset="utf-8"><div data-matrix-state="ok"><p>live</p></div><script>fetch('http://127.0.0.1:${server.address().port}/poll', { mode: 'no-cors' }).catch(() => {});</script>`);
  try {
    await promisify(execFile)('node', [CLI, page, '--out', dir, '--viewports', 'phone', '--orientations', 'portrait', '--themes', 'light', '--scales', '1', '--idle-timeout', '0'], { timeout: 30000 });
    assert.equal(JSON.parse(readFileSync(join(dir, 'report.json'), 'utf8')).cells.length, 1);
  } finally { hung.forEach((r) => r.destroy()); server.close(); rmSync(dir, { recursive: true, force: true }); }
});

test('--idle-timeout rejects a value that is not a number of milliseconds', { skip }, () => {
  assert.throws(() => execFileSync('node', [CLI, join(HERE, 'fixtures/showcase.html'), '--idle-timeout', 'soon'], { stdio: 'pipe' }),
    (e) => e.status === 2 && /received "soon".*milliseconds/.test(String(e.stderr)));
});
