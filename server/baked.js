import { createHash } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';

const MADE_FROM = { newyork: 'code.txt', circuit: 'circuit-code.txt' };

// Stands for the state of the game's code and data, from which the files in baked/ are made
async function codeOf(root) {
  const hash = createHash('sha1'), names = (await readdir(join(root, 'js'))).sort();
  for (const body of await Promise.all(names.map((name) => readFile(join(root, 'js', name))))) hash.update(body);
  return hash.digest('hex');
}

// Whether the files of a world in baked/ were made from the code as it is now
async function isCurrent(root, world = 'newyork') {
  const made = await readFile(join(root, 'baked', MADE_FROM[world]), 'utf8').catch(() => null);
  return made !== null && made === await codeOf(root);
}

export { MADE_FROM, codeOf, isCurrent };
