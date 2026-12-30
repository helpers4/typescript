/**
 * This file is part of helpers4.
 * Copyright (C) 2026 baxyz
 * SPDX-License-Identifier: LGPL-3.0-or-later
 */

import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { createTakeLatest } from './createTakeLatest';

describe('createTakeLatest — property-based', () => {
  it('only the last call gives a value, whatever the order of the answers', async () => {
    await fc.assert(fc.asyncProperty(
      fc.integer({ min: 1, max: 8 }).chain((n) => fc.shuffledSubarray([...Array(n).keys()], { minLength: n })),
      async (order) => {
        const latest = createTakeLatest();
        const tasks = order.map(() => Promise.withResolvers<number>());
        const calls = tasks.map((task) => latest.run(() => task.promise));
        // Each answer arrives before the next one is sent.
        await order.reduce((before, index) => before.then(() => tasks[index]!.resolve(index)), Promise.resolve());
        const results = await Promise.all(calls);
        const last = order.length - 1;
        expect(results.map((result) => result.latest)).toEqual(results.map((_, index) => index === last));
        expect(results[last]).toEqual({ latest: true, value: last });
      },
    ));
  });
});
