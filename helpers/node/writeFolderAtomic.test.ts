/**
 * This file is part of helpers4.
 * Copyright (C) 2026 baxyz
 * SPDX-License-Identifier: LGPL-3.0-or-later
 */

import * as fs from 'node:fs/promises';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { withTempDir } from './withTempDir';
import { writeFolderAtomic } from './writeFolderAtomic';

vi.mock('node:fs/promises', { spy: true });

const inTemp = (test: (root: string) => Promise<void>) => () => withTempDir('helpers4-test', test);
// The order of `readdir` depends on the file system.
const list = async (dir: string) => (await fs.readdir(dir)).toSorted();
const read = (...path: string[]) => fs.readFile(join(...path), 'utf-8');

describe('writeFolderAtomic', () => {
  afterEach(() => {
    vi.mocked(fs.rename).mockReset();
  });

  it('writes the files, their folders and the parents', inTemp(async (root) => {
    const dir = join(root, 'a/b');
    expect(await writeFolderAtomic(dir, new Map<string, string | Uint8Array>([['x.txt', 'x'], ['c/d/y.bin', new Uint8Array([1, 2])]]))).toBe(true);
    expect(await read(dir, 'x.txt')).toBe('x');
    expect([...(await fs.readFile(join(dir, 'c/d/y.bin')))]).toEqual([1, 2]);
    expect(await fs.readdir(join(root, 'a'))).toEqual(['b']);
  }));

  it('leaves a folder that is already there as it is', inTemp(async (root) => {
    const dir = join(root, 'a');
    await writeFolderAtomic(dir, [['x', '1']]);
    expect(await writeFolderAtomic(dir, [['x', '2'], ['y', '2']])).toBe(false);
    expect(await fs.readdir(dir)).toEqual(['x']);
    expect(await read(dir, 'x')).toBe('1');
    expect(await fs.readdir(root)).toEqual(['a']);
  }));

  it('replaces it with overwrite, without keeping its old files', inTemp(async (root) => {
    const dir = join(root, 'a');
    await writeFolderAtomic(dir, [['x', '1']]);
    expect(await writeFolderAtomic(dir, [['y', '2']], { overwrite: true })).toBe(true);
    expect(await fs.readdir(dir)).toEqual(['y']);
    expect(await writeFolderAtomic(join(root, 'b'), [['y', '2']], { overwrite: true })).toBe(true);
    expect(await list(root)).toEqual(['a', 'b']);
  }));

  it('puts the old folder back when it cannot be replaced', inTemp(async (root) => {
    const dir = join(root, 'a');
    await writeFolderAtomic(dir, [['x', '1']]);
    const { rename } = await vi.importActual<typeof fs>('node:fs/promises');
    vi.mocked(fs.rename).mockImplementationOnce(rename).mockRejectedValueOnce(new Error('disk')).mockImplementation(rename);
    await expect(writeFolderAtomic(dir, [['x', '2']], { overwrite: true })).rejects.toThrow('disk');
    expect(await read(dir, 'x')).toBe('1');
    expect(await fs.readdir(root)).toEqual(['a']);
  }));

  it('rejects and cleans up when the folder cannot be moved into place', inTemp(async (root) => {
    vi.mocked(fs.rename).mockRejectedValueOnce(new Error('disk'));
    await expect(writeFolderAtomic(join(root, 'a'), [['x', '1']])).rejects.toThrow('disk');
    expect(await fs.readdir(root)).toEqual([]);
  }));

  it('rejects and cleans up when a file cannot be written', inTemp(async (root) => {
    await expect(writeFolderAtomic(join(root, 'a'), [['x', '1'], ['x/y', '2']])).rejects.toThrow();
    expect(await fs.readdir(root)).toEqual([]);
  }));

  it.each(['../x', '..', '.', '', '/x', 'a/../../x'])('refuses the path %j before writing anything', async (name) => {
    await withTempDir('helpers4-test', async (root) => {
      await expect(writeFolderAtomic(join(root, 'a'), [['ok', '1'], [name, '2']])).rejects.toThrow(RangeError);
      expect(await fs.readdir(root)).toEqual([]);
    });
  });

  it('accepts names that only look like a way out', inTemp(async (root) => {
    expect(await writeFolderAtomic(join(root, 'a'), [['..x', '1'], ['b/../c', '2']])).toBe(true);
    expect(await list(join(root, 'a'))).toEqual(['..x', 'c']);
  }));
});
