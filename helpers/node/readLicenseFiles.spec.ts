/**
 * This file is part of helpers4.
 * Copyright (C) 2026 baxyz
 * SPDX-License-Identifier: LGPL-3.0-or-later
 */

import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { readLicenseFiles } from './readLicenseFiles';
import { withTempDir } from './withTempDir';

describe('readLicenseFiles — property-based', () => {
  it('finds a licence file whatever its case, spelling and suffix, with its text', async () => {
    const name = fc.tuple(
      fc.constantFrom('', 'MIT-', 'Apache-2.0-'),
      fc.constantFrom('LICENSE', 'licence', 'License', 'COPYING', 'NOTICE', 'UNLICENSE'),
      fc.constantFrom('', '.md', '.txt', '-MIT', '.BSD-3-Clause'),
    ).map((parts) => parts.join(''));
    const line = fc.string({ unit: 'grapheme-ascii' });
    await fc.assert(fc.asyncProperty(name, fc.array(line), async (file, lines) => {
      await withTempDir('helpers4-test', async (dir) => {
        await writeFile(join(dir, file), lines.join('\r\n'));
        await writeFile(join(dir, 'index.js'), '');
        expect(await readLicenseFiles(dir)).toEqual([{ name: file, text: lines.join('\n') }]);
      });
    }), { numRuns: 40 });
  });
});
