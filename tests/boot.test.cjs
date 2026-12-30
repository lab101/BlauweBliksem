const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const test = require('node:test');

const html = readFileSync(join(__dirname, '../index.html'), 'utf8');
const importMap = html.match(/<script type="importmap">([^]*?)<\/script>/);
const cityModules = html.match(/<template id="city-modules">([^]*?)<\/template>/)[1];
const city = [...cityModules.matchAll(/<link rel="modulepreload" href="([^"]+)"\s*\/>/g)].map((match) => match[1]);
const preloads = [...html.matchAll(/<link rel="modulepreload" href="([^"]+)"\s*\/>/g)];
const entries = [...html.matchAll(/<script type="module" src="([^"]+)"><\/script>/g)];

test('city module preloads start after the import map and before stylesheets', () => {
  assert.ok(importMap);
  assert.ok(preloads.length > 0);
  const stylesheetIndex = html.indexOf('rel="stylesheet"');
  for (const preload of preloads) {
    assert.ok(importMap.index < preload.index);
    assert.ok(preload.index < stylesheetIndex);
  }
  assert.equal(entries.length, 1);
  assert.ok(importMap.index < entries[0].index);
  assert.ok(entries[0].index < stylesheetIndex, 'the module graph starts loading early too');
  const { imports } = JSON.parse(importMap[1]);
  assert.equal(imports.three, imports['three/webgpu'], 'Three.js aliases share one module instance');
});

test('native module entry and imports share canonical preloaded URLs on GitHub Pages', () => {
  const links = preloads.map((match) => match[1]);
  assert.equal(new Set(links).size, links.length, 'each module is preloaded once');
  assert.equal(entries.length, 1);
  assert.equal(entries[0][1], './js/start.js');
  assert.ok(links.includes(entries[0][1]));
  assert.equal([...html.matchAll(/<script\b/g)].length, 2, 'the import map and the native entry');
  assert.ok(city.includes('./js/main.js'));
  const base = 'https://example.test/slop-newyork/';
  const urls = new Set(links.map((src) => new URL(src, base).href));
  for (const src of links) {
    assert.match(src, /^\.\/js\/[\w-]+\.js$/, 'preloads use the same unversioned paths as native imports');
    const source = readFileSync(join(__dirname, '..', src), 'utf8');
    for (const [, specifier] of source.matchAll(/(?:\bfrom\s*|\bimport\s*)['"](\.[^'"]+)['"]/g)) {
      const url = new URL(specifier, new URL(src, base));
      assert.ok(urls.has(url.href), `${src} imports an unpreloaded or mismatched URL: ${specifier}`);
    }
  }
});

test('the logo on the loading coin keeps the styles that centre its lightning bolt', () => {
  const css = readFileSync(join(__dirname, '../css/style.css'), 'utf8');
  assert.match(css, /\n\.mta-bullet \{[^}]*place-items: center/);
  assert.match(css, /\n\.bolt \{[^}]*width: 66%;\s*height: 66%/);
});

test('the start screen itself needs only a few files, and nothing of a world', () => {
  const first = preloads.map((match) => match[1]).filter((link) => !city.includes(link)), seen = new Set(['./js/start.js']);
  for (const file of seen) for (const [, specifier] of readFileSync(join(__dirname, '..', file), 'utf8').matchAll(/(?:\bfrom\s*|\bimport\s*)['"]\.\/([^'"]+)['"]/g)) seen.add(`./js/${specifier}`);
  assert.deepEqual([...seen].sort(), first.sort());
});

test('there is no way to London', () => {
  const page = readFileSync(join(__dirname, '../index.html'), 'utf8'), main = readFileSync(join(__dirname, '../js/main.js'), 'utf8');
  for (const text of [page, main]) assert.doesNotMatch(text, /blauwe-bliksem-map|btn-city|map-choice|london\//);
});
