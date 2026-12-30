/**
 * This file is part of helpers4.
 * Copyright (C) 2026 baxyz
 * SPDX-License-Identifier: LGPL-3.0-or-later
 */

import { test } from 'vitest';
import { createTakeLatest } from '@helpers4/promise';
import { RUN, consume } from '../../scripts/bench';

const noop = (): number => 42;

test('createTakeLatest', async ({ bench }) => {
  await bench.compare(
    bench('create a runner', () => {
      consume(createTakeLatest());
    }),
    bench('run() alone', async () => {
      consume(await createTakeLatest().run(noop));
    }),
    bench('run() replaced by another', async () => {
      const latest = createTakeLatest();
      consume(await Promise.all([latest.run(noop), latest.run(noop)]));
    }),
    RUN,
  );
});
