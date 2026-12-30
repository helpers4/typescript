/**
 * This file is part of helpers4.
 * Copyright (C) 2026 baxyz
 * SPDX-License-Identifier: LGPL-3.0-or-later
 */

import type { HelperExamples } from '../../scripts/examples/types';
import { decodeImages } from './decodeImages';

const examples: HelperExamples = {
  helper: 'decodeImages',
  category: 'browser',
  examples: [
    {
      title: 'Show a new screen once its images are ready',
      description: 'The old screen stays until then, at most one second.',
      code: `const screen = renderScreen('checkout');
await decodeImages(screen, { timeoutMs: 1000 });
container.replaceChildren(screen);`,
      assert: async () => {
        // Any object with these two methods will do: no browser is needed here.
        const image = { decode: () => Promise.resolve() };
        const screen = { matches: () => false, querySelectorAll: () => [image] } as unknown as Element;
        if (!(await decodeImages(screen, { timeoutMs: 1000 }))) throw new Error('Expected the images to be decoded');
      },
    },
  ],
};

export default examples;
