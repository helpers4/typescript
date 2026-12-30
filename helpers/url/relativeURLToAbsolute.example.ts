/**
 * This file is part of helpers4.
 * Copyright (C) 2025 baxyz
 * SPDX-License-Identifier: LGPL-3.0-or-later
 */

import { relativeURLToAbsolute } from './relativeURLToAbsolute';
import type { HelperExamples } from '../../scripts/examples/types';

const examples: HelperExamples = {
  helper: 'relativeURLToAbsolute',
  category: 'url',
  examples: [
    {
      title: 'Convert a relative URL to absolute',
      description: 'Resolves a URL on the current page, as the browser does for a link, cleaning duplicate slashes.',
      code: `relativeURLToAbsolute('/api/data')
// => 'http://localhost/api/data' (depends on document.baseURI)`,
      assert: () => {
        // Browser-only: requires document.baseURI / window.location.origin
        if (typeof document === 'undefined') return;
        const result = relativeURLToAbsolute('/api/data');
        if (!result.includes('/api/data')) throw new Error(`Expected URL to contain '/api/data', got: ${result}`);
      },
    },
    {
      title: 'Resolve against an explicit base, with no browser',
      description: 'Pass a base to use it in Node.js or during server-side rendering.',
      code: `relativeURLToAbsolute('/api/data', 'https://example.com')
// => 'https://example.com/api/data'`,
      assert: () => {
        const result = relativeURLToAbsolute('/api/data', 'https://example.com');
        if (result !== 'https://example.com/api/data') throw new Error(`Expected https://example.com/api/data, got: ${result}`);
      },
    },
    {
      title: 'Resolve a link found on a page',
      description: 'A path without a leading slash is next to the page, and `..` goes one folder up.',
      code: `relativeURLToAbsolute('../img/logo.svg', 'https://example.com/docs/intro.html')
// => 'https://example.com/img/logo.svg'`,
      assert: () => {
        const result = relativeURLToAbsolute('../img/logo.svg', 'https://example.com/docs/intro.html');
        if (result !== 'https://example.com/img/logo.svg') throw new Error(`Unexpected URL: ${result}`);
      },
    },
  ],
};

export default examples;
