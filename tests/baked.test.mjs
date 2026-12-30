import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { codeOf, isCurrent } from '../server/baked.js';

test('the files belong to the code they were made from', async () => {
  const root = await mkdtemp(join(tmpdir(), 'baked-'));
  await mkdir(join(root, 'js'));
  await mkdir(join(root, 'baked'));
  await writeFile(join(root, 'js/a.js'), 'one');
  assert.equal(await isCurrent(root), false);
  await writeFile(join(root, 'baked/code.txt'), await codeOf(root));
  assert.equal(await isCurrent(root), true);
  assert.equal(await isCurrent(root, 'circuit'), false, 'each world is baked for itself');
  await writeFile(join(root, 'js/a.js'), 'two');
  assert.equal(await isCurrent(root), false);
  await rm(root, { recursive: true });
});
