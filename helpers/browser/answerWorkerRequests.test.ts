/**
 * This file is part of helpers4.
 * Copyright (C) 2026 baxyz
 * SPDX-License-Identifier: LGPL-3.0-or-later
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { answerWorkerRequests } from './answerWorkerRequests';
import { requestWorker } from './requestWorker';

type Listener = (event: { data: unknown }) => void;

describe('answerWorkerRequests', () => {
  let listeners: Set<Listener>;
  let posted: { reply: unknown; transfer: Transferable[] }[];
  const stops: (() => void)[] = [];

  beforeEach(() => {
    listeners = new Set();
    posted = [];
    vi.stubGlobal('document', undefined);
    vi.stubGlobal('addEventListener', (_type: string, listener: Listener) => listeners.add(listener));
    vi.stubGlobal('removeEventListener', (_type: string, listener: Listener) => listeners.delete(listener));
    vi.stubGlobal('postMessage', (message: unknown, transfer: Transferable[]) => {
      posted.push({ reply: structuredClone(message, { transfer }), transfer });
    });
  });

  afterEach(() => {
    for (const stop of stops.splice(0)) stop();
    vi.unstubAllGlobals();
  });

  async function receive(data: unknown): Promise<unknown[]> {
    for (const listener of listeners) listener({ data });
    await new Promise((resolve) => setTimeout(resolve));
    return posted.map(({ reply }) => reply);
  }

  it('posts the progress, then the result', async () => {
    stops.push(answerWorkerRequests<number, number, string>(async (n, progress) => {
      progress('half');
      return n * 2;
    }));
    expect(await receive(21)).toEqual([{ type: 'progress', value: 'half' }, { type: 'result', value: 42 }]);
    expect(posted.map(({ transfer }) => transfer)).toEqual([[], []]);
  });

  it('moves what transfer lists', async () => {
    const bytes = new Uint8Array([1, 2]);
    stops.push(answerWorkerRequests<null, Uint8Array>(() => bytes, { transfer: (result) => [result.buffer as ArrayBuffer] }));
    expect(await receive(null)).toEqual([{ type: 'result', value: new Uint8Array([1, 2]) }]);
    expect(bytes.byteLength).toBe(0);
  });

  it('posts the message of an error, thrown at once or later', async () => {
    stops.push(answerWorkerRequests<string, never>((how) => {
      if (how === 'now') throw new TypeError('bad file');
      return Promise.reject(how === 'later' ? new Error('no memory') : undefined);
    }));
    await receive('now');
    await receive('later');
    expect(await receive('nothing')).toEqual([
      { type: 'error', message: 'bad file' },
      { type: 'error', message: 'no memory' },
      { type: 'error', message: 'The worker failed' },
    ]);
  });

  it('answers a result that cannot be sent as an error', async () => {
    stops.push(answerWorkerRequests<null, () => void>(() => () => undefined));
    expect(await receive(null)).toEqual([{ type: 'error', message: expect.stringContaining('could not be cloned') as string }]);
  });

  it('stops with the returned function or the signal', () => {
    const removed = vi.fn<() => void>();
    const controller = new AbortController();
    const signal = controller.signal;
    signal.removeEventListener = removed;
    answerWorkerRequests(() => 1)();
    expect(listeners.size).toBe(0);
    answerWorkerRequests(() => 1, { signal });
    expect(listeners.size).toBe(1);
    controller.abort();
    expect(listeners.size).toBe(0);
    answerWorkerRequests(() => 1, { signal: AbortSignal.abort() });
    expect(listeners.size).toBe(0);
    expect(removed).toHaveBeenCalled();
  });

  it('throws in a page, where any site could post a request', () => {
    vi.stubGlobal('document', {});
    expect(() => answerWorkerRequests(() => 1)).toThrow(TypeError);
    expect(listeners.size).toBe(0);
  });

  it('is understood by requestWorker', async () => {
    stops.push(answerWorkerRequests<string, string, number>((name, progress) => {
      progress(1);
      return `hello ${name}`;
    }));
    const page: Listener[] = [];
    vi.stubGlobal('postMessage', (reply: unknown) => page.forEach((listener) => listener({ data: reply })));
    const worker = {
      addEventListener: (type: string, listener: Listener) => type === 'message' && page.push(listener),
      postMessage: (data: unknown) => listeners.forEach((listener) => listener({ data })),
      terminate: () => undefined,
    };
    const onProgress = vi.fn<(value: number) => void>();
    expect(await requestWorker(() => worker as unknown as Worker, 'you', { onProgress })).toBe('hello you');
    expect(onProgress).toHaveBeenCalledWith(1);
  });
});
