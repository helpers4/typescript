/**
 * This file is part of helpers4.
 * Copyright (C) 2026 baxyz
 * SPDX-License-Identifier: LGPL-3.0-or-later
 */

import * as fc from 'fast-check';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createModuleWorker } from './createModuleWorker';

describe('createModuleWorker — property-based', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('starts a script directly on the origin of the page, and through a blob anywhere else', () => {
    vi.stubGlobal('Worker', class { constructor(public url: string) {} });
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:1');
    fc.assert(fc.property(fc.webUrl(), fc.webUrl(), fc.boolean(), (page, other, same) => {
      const { href, origin } = new URL(page);
      vi.stubGlobal('location', { href, origin });
      vi.stubGlobal('document', { baseURI: href });
      const script = same ? new URL('/job.js', href).href : other;
      const { url } = createModuleWorker(script) as unknown as { url: string };
      expect(url).toBe(new URL(script).origin === origin ? script : 'blob:1');
    }));
  });

  it('the script of the page imports exactly the address given, whatever it holds', async () => {
    vi.stubGlobal('Worker', class {});
    const blobs: Blob[] = [];
    vi.spyOn(URL, 'createObjectURL').mockImplementation((blob) => `blob:${blobs.push(blob as Blob)}`);
    await fc.assert(fc.asyncProperty(fc.string(), async (query) => {
      const address = new URL('https://cdn.test/job.js');
      address.search = query;
      createModuleWorker(address);
      const [, literal] = /^import (".*");URL\.revokeObjectURL\(import\.meta\.url\);$/.exec(await blobs.at(-1)!.text())!;
      expect(JSON.parse(literal!)).toBe(address.href);
    }));
  });
});
