/**
 * This file is part of helpers4.
 * Copyright (C) 2026 baxyz
 * SPDX-License-Identifier: LGPL-3.0-or-later
 */

import { onAbort } from '../_shared/_onAbort';
import type { AbortSignalLike } from '../type/AbortSignalLike';

/**
 * Options of {@link decodeImages}.
 * @since 3.1.13
 */
export interface DecodeImagesOptions {
  /** Stops waiting after this many milliseconds, so that one stalled image does not hold the page. No limit by default. */
  timeoutMs?: number;
  /** Stops waiting and rejects with `signal.reason` once aborted. */
  signal?: AbortSignalLike;
}

/**
 * Waits until the `<img>` elements of an element can be painted without a flash, before showing a
 * new screen, starting a transition or taking a capture. The element itself counts if it is an
 * image, and it does not have to be in the page.
 *
 * It never fails because of an image: a broken one is not waited for any longer. An image with
 * `loading="lazy"` out of the page may never load: remove the attribute, or set `timeoutMs`. To load
 * images from their addresses, see {@link preloadImages}.
 *
 * @param root - The element that holds the images
 * @param options - Time limit and cancellation, see {@link DecodeImagesOptions}
 * @returns A promise that resolves with `true` once every image is decoded, or `false` if one is
 *   broken or if the time ran out
 * @example
 * const screen = renderScreen('checkout');
 * await decodeImages(screen, { timeoutMs: 1000 });
 * container.replaceChildren(screen);
 * @since 3.1.13
 */
export function decodeImages(root: Element, options: DecodeImagesOptions = {}): Promise<boolean> {
  const { signal, timeoutMs } = options;
  const images = [...root.querySelectorAll('img')];
  if (root.matches('img')) images.push(root as HTMLImageElement);
  return new Promise((resolve, reject) => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const stopListening = onAbort(signal, (reason) => {
      clearTimeout(timer);
      reject(reason);
    });
    if (signal?.aborted) return;
    const finish = (decoded: boolean): void => {
      clearTimeout(timer);
      stopListening();
      resolve(decoded);
    };
    if (timeoutMs !== undefined) timer = setTimeout(finish, timeoutMs, false);
    void Promise.allSettled(images.map((image) => image.decode())).then((results) =>
      finish(results.every(({ status }) => status === 'fulfilled')));
  });
}
