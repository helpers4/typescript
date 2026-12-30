/**
 * This file is part of helpers4.
 * Copyright (C) 2026 baxyz
 * SPDX-License-Identifier: LGPL-3.0-or-later
 */

import type { HelperExamples } from '../../scripts/examples/types';
import { createModuleWorker } from './createModuleWorker';

const examples: HelperExamples = {
  helper: 'createModuleWorker',
  category: 'browser',
  examples: [
    {
      title: 'Start a worker published on a CDN',
      description: 'A browser refuses a worker script of another origin; it is imported from a script of the page instead.',
      code: `const worker = createModuleWorker('https://cdn.example.com/lib@1.2.3/worker.mjs');
worker.postMessage('go');`,
      assert: () => {
        const saved = globalThis.Worker;
        try {
          Reflect.deleteProperty(globalThis, 'Worker');
          let failed = false;
          try {
            createModuleWorker('https://cdn.example.com/worker.mjs');
          } catch (error) {
            failed = error instanceof TypeError;
          }
          if (!failed) throw new Error('Expected a TypeError outside a browser');
        } finally {
          if (saved) globalThis.Worker = saved;
        }
      },
    },
  ],
};

export default examples;
