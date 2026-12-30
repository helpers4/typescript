/**
 * This file is part of helpers4.
 * Copyright (C) 2026 baxyz
 * SPDX-License-Identifier: LGPL-3.0-or-later
 */

// The address of a worker script, when it is on another origin than the page.
function crossOriginHref(url: string | URL): string | undefined {
  const page = globalThis.location?.href;
  const target = URL.parse(url, globalThis.document?.baseURI ?? page);
  const isRemote = target !== null && /^https?:$/.test(target.protocol) && target.origin !== globalThis.location?.origin;
  return isRemote ? target.href : undefined;
}

/**
 * Starts a module worker, even from a script on another origin, such as a library loaded from a
 * CDN: a browser refuses `new Worker(url)` there. The worker is then a one-line script of the page
 * that imports the real one.
 *
 * For a script on another origin, the server must allow it to be imported (CORS), and a
 * `Content-Security-Policy` of the page must allow `blob:` in `worker-src`. In the worker,
 * `import.meta.url` is still the address of the real script.
 *
 * Bundlers only find the script of a worker in `new Worker(new URL('./job.js', import.meta.url),
 * { type: 'module' })` written in place: use this helper with the address of a file that exists as
 * it is.
 *
 * @param url - The address of the script, relative to the page when it is not complete
 * @param options - The `name` and `credentials` of the worker
 * @returns The worker
 * @throws {TypeError} Outside a browser (no `Worker`)
 * @example
 * const worker = createModuleWorker('https://cdn.example.com/lib@1.2.3/worker.mjs');
 * @since 3.1.13
 */
export function createModuleWorker(url: string | URL, options: Omit<WorkerOptions, 'type'> = {}): Worker {
  if (typeof globalThis.Worker !== 'function') throw new TypeError('createModuleWorker needs a browser (no Worker constructor)');
  const href = crossOriginHref(url);
  if (href === undefined) return new globalThis.Worker(url, { ...options, type: 'module' });
  // The script frees its own address once it runs: the page cannot tell when the worker has read it.
  const script = `import ${JSON.stringify(href)};URL.revokeObjectURL(import.meta.url);`;
  const blob = new Blob([script], { type: 'text/javascript' });
  return new globalThis.Worker(URL.createObjectURL(blob), { ...options, type: 'module' });
}
