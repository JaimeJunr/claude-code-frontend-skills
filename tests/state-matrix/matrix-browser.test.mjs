// Needs playwright-core (or playwright) and a Chrome: skipped when either is missing.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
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
    assert.equal(at('phone-portrait-dark-x1').themeApplied, 'dark');
    const problems = (id) => at(id).problems.map((p) => `${p.state}:${p.kind}`);
    assert.ok(problems('phone-portrait-light-x1').includes('long-text:content-wider-than-box'));
    assert.ok(!problems('phone-portrait-light-x1').some((p) => p.startsWith('fits:')));
    assert.ok(!problems('phone-portrait-light-x1').some((p) => p.startsWith('empty:')));
  } finally { rmSync(out, { recursive: true, force: true }); }
});

test('--strict exits 1 when a problem is found', { skip }, () => {
  const out = mkdtempSync(join(tmpdir(), 'matrix-test-'));
  try {
    assert.throws(() => execFileSync('node', [CLI, FIXTURE, '--out', out, '--viewports', 'phone', '--orientations', 'portrait', '--themes', 'light', '--scales', '1', '--strict'], { stdio: 'pipe' }), (e) => e.status === 1);
    assert.ok(existsSync(join(out, 'report.json')));
  } finally { rmSync(out, { recursive: true, force: true }); }
});
