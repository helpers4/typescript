/**
 * This file is part of helpers4.
 * Copyright (C) 2026 baxyz
 * SPDX-License-Identifier: LGPL-3.0-or-later
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createModuleWorker } from './createModuleWorker';

class FakeWorker {
  constructor(public url: string | URL, public options: WorkerOptions) {}
}

const start = (url: string | URL, options?: Omit<WorkerOptions, 'type'>) =>
  createModuleWorker(url, options) as unknown as FakeWorker;

describe('createModuleWorker', () => {
  let blobs: Blob[];

  beforeEach(() => {
    blobs = [];
    vi.stubGlobal('Worker', FakeWorker);
    vi.stubGlobal('location', { href: 'https://app.test/page/', origin: 'https://app.test' });
    vi.stubGlobal('document', { baseURI: 'https://app.test/base/' });
    vi.spyOn(URL, 'createObjectURL').mockImplementation((blob) => `blob:${blobs.push(blob as Blob)}`);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it.each(['/job.js', 'job.js', 'https://app.test/job.js', 'data:text/javascript,1', 'blob:https://app.test/1'])(
    'starts %s directly',
    (url) => {
      expect(start(url)).toEqual({ url, options: { type: 'module' } });
      expect(blobs).toEqual([]);
    },
  );

  it('imports a script of another origin from a script of the page', async () => {
    const worker = start(new URL('https://cdn.test/a"b.js?v=1'), { name: 'job' });
    expect(worker).toEqual({ url: 'blob:1', options: { name: 'job', type: 'module' } });
    expect(blobs[0]!.type).toBe('text/javascript');
    expect(await blobs[0]!.text()).toBe('import "https://cdn.test/a%22b.js?v=1";URL.revokeObjectURL(import.meta.url);');
  });

  it('counts another port or scheme as another origin', () => {
    expect(start('https://app.test:8443/job.js').url).toBe('blob:1');
    expect(start('http://app.test/job.js').url).toBe('blob:2');
  });

  it('resolves on the base of the document, which may be on another origin', async () => {
    vi.stubGlobal('document', { baseURI: 'https://cdn.test/lib/' });
    expect(start('job.js').url).toBe('blob:1');
    expect(await blobs[0]!.text()).toContain('"https://cdn.test/lib/job.js"');
  });

  it('works in a worker, which has a location but no document', () => {
    vi.stubGlobal('document', undefined);
    expect(start('/job.js').url).toBe('/job.js');
    expect(start('//cdn.test/job.js').url).toBe('blob:1');
  });

  it('leaves an address it cannot resolve to the browser', () => {
    vi.stubGlobal('document', undefined);
    vi.stubGlobal('location', undefined);
    expect(start('/job.js').url).toBe('/job.js');
  });

  it('throws a TypeError outside a browser', () => {
    vi.stubGlobal('Worker', undefined);
    expect(() => createModuleWorker('/job.js')).toThrow(TypeError);
  });
});
