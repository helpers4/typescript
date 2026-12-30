/**
 * This file is part of helpers4.
 * Copyright (C) 2026 baxyz
 * SPDX-License-Identifier: LGPL-3.0-or-later
 */

import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { withTempDir } from './withTempDir';
import { writeFolderAtomic } from './writeFolderAtomic';

// Files end in `.txt` and folders do not, so that a file never takes the place of a folder.
const path = fc.tuple(fc.array(fc.constantFrom('a', 'b', 'é'), { maxLength: 3 }), fc.constantFrom('x', 'y', 'z'))
  .map(([folders, name]) => [...folders, `${name}.txt`].join('/'));
const files = fc.dictionary(path, fc.string({ unit: 'grapheme' }), { maxKeys: 40, noNullPrototype: true });

describe('writeFolderAtomic — property-based', () => {
  it('the folder holds exactly the files given, and nothing is left next to it', async () => {
    await fc.assert(fc.asyncProperty(files, files, async (old, content) => {
      await withTempDir('helpers4-test', async (root) => {
        const dir = join(root, 'out');
        await writeFolderAtomic(dir, Object.entries(old));
        await writeFolderAtomic(dir, Object.entries(content), { overwrite: true });
        const entries = await readdir(dir, { recursive: true, withFileTypes: true });
        const found = await Promise.all(entries.filter((entry) => entry.isFile()).map(async (entry) => {
          const full = join(entry.parentPath, entry.name);
          return [full.slice(dir.length + 1).replaceAll('\\', '/'), await readFile(full, 'utf-8')];
        }));
        expect(Object.fromEntries(found)).toEqual(content);
        expect(await readdir(root)).toEqual(['out']);
      });
    }), { numRuns: 40 });
  });

  it('of several writers at once, exactly one wins, with all its files', async () => {
    await fc.assert(fc.asyncProperty(fc.integer({ max: 6, min: 2 }), async (count) => {
      await withTempDir('helpers4-test', async (root) => {
        const dir = join(root, 'out');
        const won = await Promise.all(Array.from({ length: count }, (_, i) => writeFolderAtomic(dir, [['a.txt', `${i}`], ['b/c.txt', `${i}`]])));
        const winner = `${won.indexOf(true)}`;
        expect(won.filter(Boolean)).toHaveLength(1);
        expect([await readFile(join(dir, 'a.txt'), 'utf-8'), await readFile(join(dir, 'b/c.txt'), 'utf-8')]).toEqual([winner, winner]);
        expect(await readdir(root)).toEqual(['out']);
      });
    }), { numRuns: 30 });
  });
});
