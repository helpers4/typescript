/**
 * This file is part of helpers4.
 * Copyright (C) 2026 baxyz
 * SPDX-License-Identifier: LGPL-3.0-or-later
 */

import * as fc from 'fast-check';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { answerWorkerRequests } from './answerWorkerRequests';
import type { WorkerReply } from './requestWorker';

describe('answerWorkerRequests — property-based', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('answers any request once, after its progress, with the result or the error', async () => {
    await fc.assert(fc.asyncProperty(fc.jsonValue(), fc.array(fc.integer()), fc.boolean(), async (request, steps, fails) => {
      const replies: WorkerReply<unknown, number>[] = [];
      const answered = Promise.withResolvers<void>();
      let receive!: (event: { data: unknown }) => void;
      vi.stubGlobal('document', undefined);
      vi.stubGlobal('addEventListener', (_type: string, listener: typeof receive) => { receive = listener; });
      vi.stubGlobal('postMessage', (reply: WorkerReply<unknown, number>) => {
        replies.push(reply);
        if (reply.type !== 'progress') answered.resolve();
      });
      answerWorkerRequests<unknown, unknown, number>((data, progress) => {
        steps.forEach(progress);
        if (fails) throw new Error('failed');
        return data;
      });
      receive({ data: request });
      await answered.promise;
      const last = fails ? { message: 'failed', type: 'error' } : { type: 'result', value: request };
      expect(replies).toEqual([...steps.map((value) => ({ type: 'progress', value })), last]);
    }));
  });
});
