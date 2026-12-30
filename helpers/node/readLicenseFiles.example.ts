/**
 * This file is part of helpers4.
 * Copyright (C) 2026 baxyz
 * SPDX-License-Identifier: LGPL-3.0-or-later
 */

import { writeFile } from 'node:fs/promises';
import type { HelperExamples } from '../../scripts/examples/types';
import { readLicenseFiles } from './readLicenseFiles';
import { withTempDir } from './withTempDir';

const examples: HelperExamples = {
  helper: 'readLicenseFiles',
  category: 'node',
  examples: [
    {
      title: 'Collect the licence of a dependency',
      description: 'For the third-party notices of an application or a bundle.',
      code: `const files = await readLicenseFiles('node_modules/some-package');
files.map(({ name }) => name) // => ['LICENSE', 'NOTICE.txt']`,
      assert: async () => {
        const names = await withTempDir('licenses', async (dir) => {
          await Promise.all(['NOTICE.txt', 'LICENSE', 'index.js'].map((name) => writeFile(`${dir}/${name}`, name)));
          return (await readLicenseFiles(dir)).map(({ name }) => name);
        });
        if (names.join() !== 'LICENSE,NOTICE.txt') throw new Error(`Unexpected files: ${names.join()}`);
      },
    },
  ],
};

export default examples;
