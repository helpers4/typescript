/**
 * This file is part of helpers4.
 * Copyright (C) 2026 baxyz
 * SPDX-License-Identifier: LGPL-3.0-or-later
 */

import { test } from 'vitest';
import { isSafe } from '@helpers4/url';
import { RUN, consume } from '../../scripts/bench';

test('isSafe', async ({ bench }) => {
  await bench.compare(
    bench('path', () => {
      consume(isSafe('/about?tab=1'));
    }),
    bench('https link', () => {
      consume(isSafe('https://example.com/some/path?query=thing#fragment'));
    }),
    bench('hidden javascript:', () => {
      consume(isSafe('  java\nscript:alert(1)'));
    }),
    RUN,
  );
});
