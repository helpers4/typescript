/**
 * This file is part of helpers4.
 * Copyright (C) 2026 baxyz
 * SPDX-License-Identifier: LGPL-3.0-or-later
 */

import type { HelperExamples } from '../../scripts/examples/types';
import { createTakeLatest } from './createTakeLatest';

const wait = <T>(ms: number, value: T) => new Promise<T>((resolve) => setTimeout(resolve, ms, value));

const examples: HelperExamples = {
  helper: 'createTakeLatest',
  category: 'promise',
  examples: [
    {
      title: 'Ignore an old answer that arrives late',
      description: 'The first search is slower than the second one: its answer is dropped.',
      code: `const search = createTakeLatest();
const first = search.run(() => wait(20, 'results for "a"'));
const second = search.run(() => wait(5, 'results for "ab"'));
await first // => { latest: false }
await second // => { latest: true, value: 'results for "ab"' }`,
      assert: async () => {
        const search = createTakeLatest();
        const first = search.run(() => wait(20, 'a'));
        const second = search.run(() => wait(5, 'ab'));
        if ((await first).latest) throw new Error('Expected the first call to be dropped');
        const result = await second;
        if (!result.latest || result.value !== 'ab') throw new Error('Expected the value of the second call');
      },
    },
    {
      title: 'Stop the work of a replaced call',
      description: '`onStale` runs as soon as a newer call starts, or on `cancel()`.',
      code: `await search.run(({ onStale }) => {
  const controller = new AbortController();
  onStale(() => controller.abort());
  return fetch(url, { signal: controller.signal });
});`,
      assert: async () => {
        const search = createTakeLatest();
        let stopped = false;
        const call = search.run(({ onStale }) => {
          onStale(() => { stopped = true; });
          return wait(5, 1);
        });
        search.cancel();
        if (!stopped || (await call).latest) throw new Error('Expected the call to be stopped');
      },
    },
  ],
};

export default examples;
