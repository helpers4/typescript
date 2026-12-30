/**
 * This file is part of helpers4.
 * Copyright (C) 2026 baxyz
 * SPDX-License-Identifier: LGPL-3.0-or-later
 */

import { describe, expect, it, vi } from 'vitest';
import { createTakeLatest } from './createTakeLatest';
import type { LatestCall } from './createTakeLatest';

describe('createTakeLatest', () => {
  it('gives the value of a lone call, synchronous or not', async () => {
    const latest = createTakeLatest();
    expect(await latest.run(() => 1)).toEqual({ latest: true, value: 1 });
    expect(await latest.run(async () => 2)).toEqual({ latest: true, value: 2 });
  });

  it('drops the answer of a replaced call, even when it comes last', async () => {
    const latest = createTakeLatest();
    const slow = Promise.withResolvers<string>();
    const first = latest.run(() => slow.promise);
    const second = latest.run(async () => 'new');
    expect(await second).toEqual({ latest: true, value: 'new' });
    slow.resolve('old');
    expect(await first).toEqual({ latest: false });
  });

  it('rejects when the latest call fails, and drops the error of a replaced one', async () => {
    const latest = createTakeLatest();
    await expect(latest.run(() => Promise.reject(new Error('boom')))).rejects.toThrow('boom');
    await expect(latest.run(() => { throw new Error('sync'); })).rejects.toThrow('sync');
    const slow = Promise.withResolvers<string>();
    const first = latest.run(() => slow.promise);
    void latest.run(() => 1);
    slow.reject(new Error('old'));
    expect(await first).toEqual({ latest: false });
  });

  it('tells a call when it is replaced, once', async () => {
    const latest = createTakeLatest();
    const slow = Promise.withResolvers<void>();
    const stale = vi.fn<() => void>();
    let call!: LatestCall;
    const first = latest.run((c) => {
      call = c;
      c.onStale(stale);
      return slow.promise;
    });
    expect(call.isLatest()).toBe(true);
    expect(stale).not.toHaveBeenCalled();
    void latest.run(() => slow.promise);
    void latest.run(() => slow.promise);
    expect(call.isLatest()).toBe(false);
    expect(stale).toHaveBeenCalledTimes(1);
    const late = vi.fn<() => void>();
    call.onStale(late);
    expect(late).toHaveBeenCalledTimes(1);
    slow.resolve();
    await first;
  });

  it('does not tell a call that has ended', async () => {
    const latest = createTakeLatest();
    const stale = vi.fn<() => void>();
    await latest.run(({ onStale }) => onStale(stale));
    await latest.run(() => 1);
    expect(stale).not.toHaveBeenCalled();
  });

  it('cancel makes the current call stale', async () => {
    const latest = createTakeLatest();
    latest.cancel();
    const stale = vi.fn<() => void>();
    const call = latest.run(async ({ onStale }) => onStale(stale));
    latest.cancel();
    expect(stale).toHaveBeenCalledTimes(1);
    expect(await call).toEqual({ latest: false });
    expect(await latest.run(() => 1)).toEqual({ latest: true, value: 1 });
  });
});
