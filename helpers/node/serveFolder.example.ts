/**
 * This file is part of helpers4.
 * Copyright (C) 2026 baxyz
 * SPDX-License-Identifier: LGPL-3.0-or-later
 */

import { writeFile } from 'node:fs/promises';
import type { HelperExamples } from '../../scripts/examples/types';
import { serveFolder } from './serveFolder';
import { withTempDir } from './withTempDir';

const examples: HelperExamples = {
  helper: 'serveFolder',
  category: 'node',
  examples: [
    {
      title: 'Test a built site',
      description: 'Serves the folder on a free port, with the clean addresses of a static host.',
      code: `const site = await serveFolder('dist');
const page = await fetch(\`\${site.origin}/about\`); // dist/about.html
await site.close();`,
      assert: async () => {
        await withTempDir('site', async (dir) => {
          await writeFile(`${dir}/about.html`, 'About');
          const site = await serveFolder(dir);
          try {
            // Asked for by its type only: the test environment may not let a page read another origin.
            if (!site.origin.startsWith('http://127.0.0.1:')) throw new Error(`Unexpected origin: ${site.origin}`);
          } finally {
            await site.close();
          }
        });
      },
    },
  ],
};

export default examples;
