/**
 * This file is part of helpers4.
 * Copyright (C) 2026 baxyz
 * SPDX-License-Identifier: LGPL-3.0-or-later
 */

import { afterEach, describe, expect, it, vi } from 'vitest';
import { decodeImages } from './decodeImages';

function image(decode: () => Promise<void>): HTMLImageElement {
  const element = document.createElement('img');
  element.decode = decode;
  return element;
}

function box(...children: Element[]): Element {
  const inner = document.createElement('p');
  inner.append(...children);
  const root = document.createElement('div');
  root.append(inner);
  return root;
}

const never = () => new Promise<void>(() => undefined);

describe('decodeImages', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('waits for every image, however deep', async () => {
    const slow = Promise.withResolvers<void>();
    const done = vi.fn<(decoded: boolean) => void>();
    const promise = decodeImages(box(image(async () => undefined), image(() => slow.promise))).then(done);
    await new Promise((resolve) => setTimeout(resolve));
    expect(done).not.toHaveBeenCalled();
    slow.resolve();
    await promise;
    expect(done).toHaveBeenCalledWith(true);
  });

  it('waits for the element itself when it is an image', async () => {
    const decode = vi.fn<() => Promise<void>>(async () => undefined);
    expect(await decodeImages(image(decode))).toBe(true);
    expect(decode).toHaveBeenCalledTimes(1);
  });

  it('has nothing to wait for without images', async () => {
    expect(await decodeImages(box())).toBe(true);
  });

  it('does not fail on a broken image, and still waits for the others', async () => {
    const other = vi.fn<() => Promise<void>>(async () => undefined);
    expect(await decodeImages(box(image(() => Promise.reject(new Error('broken'))), image(other)))).toBe(false);
    expect(other).toHaveBeenCalled();
  });

  it('gives up after timeoutMs', async () => {
    vi.useFakeTimers();
    const promise = decodeImages(box(image(never)), { timeoutMs: 500 });
    await vi.advanceTimersByTimeAsync(499);
    expect(vi.getTimerCount()).toBe(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(await promise).toBe(false);
  });

  it('leaves no timer nor listener once done', async () => {
    vi.useFakeTimers();
    const { signal } = new AbortController();
    const remove = vi.spyOn(signal, 'removeEventListener');
    await decodeImages(box(image(async () => undefined)), { signal, timeoutMs: 500 });
    expect(vi.getTimerCount()).toBe(0);
    expect(remove).toHaveBeenCalled();
  });

  it('rejects with the reason when aborted, before or during', async () => {
    vi.useFakeTimers();
    const controller = new AbortController();
    const promise = decodeImages(box(image(never)), { signal: controller.signal, timeoutMs: 500 });
    controller.abort(new Error('stop'));
    await expect(promise).rejects.toThrow('stop');
    expect(vi.getTimerCount()).toBe(0);
    const decode = vi.fn<() => Promise<void>>(never);
    await expect(decodeImages(box(image(decode)), { signal: AbortSignal.abort(new Error('late')) })).rejects.toThrow('late');
    expect(decode).not.toHaveBeenCalled();
  });
});
