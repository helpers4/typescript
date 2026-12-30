/**
 * This file is part of helpers4.
 * Copyright (C) 2026 baxyz
 * SPDX-License-Identifier: LGPL-3.0-or-later
 */

import type { HelperExamples } from '../../scripts/examples/types';
import { isSafe } from './isSafe';

const examples: HelperExamples = {
  helper: 'isSafe',
  category: 'url',
  examples: [
    {
      title: 'Check a link written by a user',
      description: 'A `javascript:` link runs code in the page, even when a tab or a line break hides it.',
      code: `isSafe('https://example.com') // => true
isSafe('/about') // => true
isSafe('java\\nscript:alert(1)') // => false`,
      assert: () => {
        if (!isSafe('https://example.com') || !isSafe('/about')) throw new Error('Expected safe links');
        if (isSafe('java\nscript:alert(1)')) throw new Error('Expected an unsafe link');
      },
    },
    {
      title: 'Choose the schemes to accept',
      description: 'A link without a scheme is always accepted: it stays on the scheme of the page.',
      code: `isSafe('mailto:me@example.com', ['https']) // => false`,
      assert: () => {
        if (isSafe('mailto:me@example.com', ['https'])) throw new Error('Expected a refused scheme');
      },
    },
  ],
};

export default examples;
