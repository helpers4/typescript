/**
 * This file is part of helpers4.
 * Copyright (C) 2026 baxyz
 * SPDX-License-Identifier: LGPL-3.0-or-later
 */

import type { HelperExamples } from '../../scripts/examples/types';
import { answerWorkerRequests } from './answerWorkerRequests';

const examples: HelperExamples = {
  helper: 'answerWorkerRequests',
  category: 'browser',
  examples: [
    {
      title: 'Write the worker of requestWorker',
      description: 'Returns a result, reports progress and turns a thrown error into a rejection on the page.',
      code: `// count.js, started with requestWorker('/count.js', 'some text')
answerWorkerRequests<string, number>((text) => text.split(' ').length);`,
      assert: async () => {
        const scope = globalThis as unknown as Record<string, unknown>;
        const saved = { add: scope.addEventListener, document: scope.document, post: scope.postMessage, remove: scope.removeEventListener };
        try {
          scope.document = undefined;
          let listener: ((event: { data: string }) => void) | undefined;
          const replies: unknown[] = [];
          scope.addEventListener = (_type: string, added: typeof listener) => { listener = added; };
          scope.removeEventListener = () => undefined;
          scope.postMessage = (reply: unknown) => replies.push(reply);
          answerWorkerRequests<string, number>((text) => text.split(' ').length);
          listener?.({ data: 'some text' });
          await Promise.resolve();
          await Promise.resolve();
          if (JSON.stringify(replies) !== '[{"type":"result","value":2}]') throw new Error(`Unexpected replies: ${JSON.stringify(replies)}`);
        } finally {
          Object.assign(scope, { addEventListener: saved.add, document: saved.document, postMessage: saved.post, removeEventListener: saved.remove });
        }
      },
    },
  ],
};

export default examples;
