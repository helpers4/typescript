/**
 * This file is part of helpers4.
 * Copyright (C) 2026 baxyz
 * SPDX-License-Identifier: LGPL-3.0-or-later
 */

import { test } from 'vitest';
import { codeBlock } from '@helpers4/markdown';
import { RUN, consume } from '../../scripts/bench';

const LONG = 'const a = `b`;\n'.repeat(1000);

test('codeBlock', async ({ bench }) => {
  await bench.compare(
    bench('one line', () => {
      consume(codeBlock('const a = 1;', 'ts'));
    }),
    bench('with a nested fence', () => {
      consume(codeBlock('```\nnested\n```'));
    }),
    bench('1000 lines', () => {
      consume(codeBlock(LONG, 'ts'));
    }),
    RUN,
  );
});
