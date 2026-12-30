/**
 * This file is part of helpers4.
 * Copyright (C) 2026 baxyz
 * SPDX-License-Identifier: LGPL-3.0-or-later
 */

import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { readLicenseFiles } from './readLicenseFiles';
import { withTempDir } from './withTempDir';

async function namesFound(files: string[]): Promise<string[]> {
  return withTempDir('helpers4-test', async (dir) => {
    await mkdir(join(dir, 'LICENSES'));
    await mkdir(join(dir, 'license'));
    await Promise.all(files.map((file) => writeFile(join(dir, file), file)));
    return (await readLicenseFiles(dir)).map(({ name }) => name);
  });
}

describe('readLicenseFiles', () => {
  it('finds licence, notice and copyright files, sorted', async () => {
    const files = [
      'COPYING', 'COPYING.LESSER', 'COPYRIGHT', 'LICENCE.md', 'LICENSE', 'LICENSE-APACHE-2.0', 'LICENSES.txt', 'MIT-LICENSE.txt', 'NOTICE', 'UNLICENSE',
    ];
    expect(await namesFound(files.toReversed())).toEqual(files);
  });

  it('leaves out the other files', async () => {
    expect(await namesFound(['README.md', 'license.js', 'license.d.ts', 'LICENSE.json', 'licensee', 'my licence'])).toEqual([]);
  });

  it('reads the LICENSES folder', async () => {
    expect(await namesFound(['LICENSES/MIT.txt', 'LICENSES/CC0-1.0.txt'])).toEqual(['LICENSES/CC0-1.0.txt', 'LICENSES/MIT.txt']);
  });

  it('gives the text with plain line endings', async () => {
    await withTempDir('helpers4-test', async (dir) => {
      await writeFile(join(dir, 'LICENSE'), '\ufeffMIT\r\n\r\nPermission\n');
      expect(await readLicenseFiles(dir)).toEqual([{ name: 'LICENSE', text: 'MIT\n\nPermission\n' }]);
    });
  });

  it('rejects when the folder does not exist', async () => {
    await expect(readLicenseFiles('/does/not/exist')).rejects.toThrow('ENOENT');
  });
});
