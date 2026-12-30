/**
 * This file is part of helpers4.
 * Copyright (C) 2026 baxyz
 * SPDX-License-Identifier: LGPL-3.0-or-later
 */

/**
 * What a task given to {@link TakeLatest} knows about its own call.
 * @since 3.1.13
 */
export interface LatestCall {
  /** Whether no newer call was made, and {@link TakeLatest.cancel} was not called. */
  isLatest(): boolean;
  /**
   * Calls `listener` once, as soon as the call is no longer the latest: at once if it already is
   * not, never if the task ends first. Stop the work there, for instance with an `AbortController`.
   */
  onStale(listener: () => void): void;
}

/**
 * How a call ended: with its value, or replaced by a newer one.
 * @since 3.1.13
 */
export type LatestResult<T> = { latest: true; value: T } | { latest: false };

/**
 * A runner created by {@link createTakeLatest}.
 * @since 3.1.13
 */
export interface TakeLatest {
  /**
   * Starts `task` at once, and makes the call before it stale. Resolves with the value if the call
   * is still the latest when the task ends, or else with `{ latest: false }`, even if the task
   * failed: the error of an answer nobody waits for is of no use.
   */
  run<T>(task: (call: LatestCall) => T | Promise<T>): Promise<LatestResult<T>>;
  /** Makes the current call stale without starting another, for instance when a view is closed. */
  cancel(): void;
}

/**
 * Creates a runner that keeps only the answer of the newest call: for a search as you type, a
 * preview or a page load, where an old, slower answer must not replace a newer one.
 *
 * All tasks run (nothing is queued, see {@link createMutex} for that, nor delayed, see
 * `debounce`): a task that can stop early does it with {@link LatestCall.onStale}.
 *
 * @returns A {@link TakeLatest}
 * @example
 * const search = createTakeLatest();
 * input.addEventListener('input', async () => {
 *   const result = await search.run(({ onStale }) => {
 *     const controller = new AbortController();
 *     onStale(() => controller.abort());
 *     return fetchJson(`/search?q=${input.value}`, { signal: controller.signal });
 *   });
 *   if (result.latest) show(result.value);
 * });
 * @since 3.1.13
 */
export function createTakeLatest(): TakeLatest {
  // The listeners of the current call; a call is the latest as long as its own set is here.
  let current: Set<() => void> | undefined;

  function replace(next: Set<() => void> | undefined): void {
    const stale = current;
    current = next;
    for (const listener of stale ?? []) listener();
  }

  async function run<T>(task: (call: LatestCall) => T | Promise<T>): Promise<LatestResult<T>> {
    const listeners = new Set<() => void>();
    const isLatest = (): boolean => current === listeners;
    replace(listeners);
    try {
      const value = await task({
        isLatest,
        onStale: (listener) => {
          if (isLatest()) listeners.add(listener);
          else listener();
        },
      });
      return isLatest() ? { latest: true, value } : { latest: false };
    } catch (error) {
      if (isLatest()) throw error;
      return { latest: false };
    } finally {
      listeners.clear();
    }
  }

  return { run, cancel: () => replace(undefined) };
}
