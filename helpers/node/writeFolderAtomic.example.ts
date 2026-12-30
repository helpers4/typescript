/**
 * This file is part of helpers4.
 * Copyright (C) 2026 baxyz
 * SPDX-License-Identifier: LGPL-3.0-or-later
 */

import { readdir } from 'node:fs/promises';
import type { HelperExamples } from '../../scripts/examples/types';
import { withTempDir } from './withTempDir';
import { writeFolderAtomic } from './writeFolderAtomic';

const examples: HelperExamples = {
  helper: 'writeFolderAtomic',
  category: 'node',
  examples: [
    {
      title: 'Fill a cache folder that several programs share',
      description: 'The folder is there with all its files, or not at all. The first one to finish wins.',
      code: `const files = new Map([['index.json', '{}'], ['layers/0.svg', '<svg/>']]);
await writeFolderAtomic('cache/3f2a', files) // => true
await writeFolderAtomic('cache/3f2a', files) // => false, it is there already`,
      assert: async () => {
        await withTempDir('cache', async (root) => {
          const files = new Map([['index.json', '{}'], ['layers/0.svg', '<svg/>']]);
          if (!(await writeFolderAtomic(`${root}/3f2a`, files))) throw new Error('Expected the folder to be written');
          if (await writeFolderAtomic(`${root}/3f2a`, files)) throw new Error('Expected the folder to be kept');
          if ((await readdir(root)).join() !== '3f2a') throw new Error('Expected no other folder');
        });
      },
    },
  ],
};

export default examples;
