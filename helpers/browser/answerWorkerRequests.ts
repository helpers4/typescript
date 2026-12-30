/**
 * This file is part of helpers4.
 * Copyright (C) 2026 baxyz
 * SPDX-License-Identifier: LGPL-3.0-or-later
 */

import { onAbort } from '../_shared/_onAbort';
import { extractErrorMessage } from '../string/extractErrorMessage';
import type { AbortSignalLike } from '../type/AbortSignalLike';
import type { WorkerReply } from './requestWorker';

/**
 * Options of {@link answerWorkerRequests}.
 * @since 3.1.13
 */
export interface AnswerWorkerRequestsOptions<Result> {
  /** Lists the parts of a result to move to the page instead of copying them, such as the buffer of a `Uint8Array`. */
  transfer?: (result: Result) => Transferable[];
  /** Stops answering once aborted. */
  signal?: AbortSignalLike;
}

/** The part of a worker's global scope used here: the `dom` lib only types the one of a page. */
interface WorkerScope {
  postMessage(message: unknown, transfer: Transferable[]): void;
  addEventListener(type: 'message', listener: (event: MessageEvent) => void): void;
  removeEventListener(type: 'message', listener: (event: MessageEvent) => void): void;
}

/**
 * The worker's side of {@link requestWorker}: calls `handler` with each request posted to the
 * worker, and posts what it returns, its progress, or the message of the error it throws. Call it
 * once, at the top level of the worker's script.
 *
 * A result that cannot be sent (a function, a DOM node) is answered as an error, so the page never
 * waits for nothing. `requestWorker` starts a worker for one request; a worker you keep can answer
 * several, but its replies do not say which request they are for: send one at a time.
 *
 * @param handler - Does the job. Gets the request and a function that reports progress.
 * @param options - Transferables and cancellation, see {@link AnswerWorkerRequestsOptions}
 * @returns A function that stops answering
 * @throws {TypeError} In a page: there, it would answer any site that posts a message to the window
 * @example
 * // bake.js, the worker
 * answerWorkerRequests<{ file: string }, Uint8Array, number>(
 *   async ({ file }, progress) => {
 *     progress(0);
 *     return bake(file);
 *   },
 *   { transfer: (bytes) => [bytes.buffer] },
 * );
 * @since 3.1.13
 */
export function answerWorkerRequests<Request, Result, Progress = never>(
  handler: (request: Request, progress: (value: Progress) => void) => Result | Promise<Result>,
  options: AnswerWorkerRequestsOptions<Result> = {},
): () => void {
  if (globalThis.document !== undefined) throw new TypeError('answerWorkerRequests must be called in a worker, not in a page');
  // Safe once pages are ruled out: `globalThis` is then the scope of the worker.
  const scope = globalThis as unknown as WorkerScope;
  const post = (reply: WorkerReply<Result, Progress>, transfer: Transferable[] = []): void => scope.postMessage(reply, transfer);

  async function answer(event: MessageEvent): Promise<void> {
    try {
      const value = await handler(event.data as Request, (progress) => post({ type: 'progress', value: progress }));
      post({ type: 'result', value }, options.transfer?.(value));
    } catch (error) {
      post({ type: 'error', message: extractErrorMessage(error, { fallback: 'The worker failed', withName: false }) });
    }
  }

  const listener = (event: MessageEvent): void => void answer(event);
  let stopListening: (() => void) | undefined;
  const stop = (): void => {
    stopListening?.();
    scope.removeEventListener('message', listener);
  };
  scope.addEventListener('message', listener);
  stopListening = onAbort(options.signal, stop);
  return stop;
}
