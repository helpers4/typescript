/**
 * This file is part of helpers4.
 * Copyright (C) 2026 baxyz
 * SPDX-License-Identifier: LGPL-3.0-or-later
 */

// @vitest-environment node

import { mkdir, writeFile } from 'node:fs/promises';
import { get } from 'node:http';
import { join } from 'node:path';
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { serveFolder } from './serveFolder';
import { withTempDir } from './withTempDir';

// Sends the path as it is, where `fetch` would resolve the `..` first.
const read = (port: string, path: string): Promise<string> => new Promise((resolve, reject) => {
  get({ host: '127.0.0.1', path, port }, (response) => {
    let body = '';
    response.on('data', (chunk) => (body += String(chunk)));
    response.on('end', () => resolve(body));
  }).on('error', reject);
});

describe('serveFolder — property-based', () => {
  it('no path leads out of the folder, and the server survives them all', async () => {
    await withTempDir('helpers4-test', async (dir) => {
      await mkdir(join(dir, 'site/a'), { recursive: true });
      await Promise.all(['secret', 'secret.html', 'site-secret'].map((name) => writeFile(join(dir, name), 'SECRET')));
      await writeFile(join(dir, 'site/a/index.html'), 'page');
      const site = await serveFolder(join(dir, 'site'));
      const { port } = new URL(site.origin);
      const part = fc.constantFrom('..', '%2e%2e', '.', 'a', '/', '%2f', '%5c', '\\', '%00', '%', '-secret', 'secret', '?', '//', 'site');
      try {
        await fc.assert(fc.asyncProperty(fc.array(part, { maxLength: 10 }), async (parts) => {
          expect(await read(port, `/${parts.join('')}`)).not.toContain('SECRET');
        }), { numRuns: 500 });
        expect(await read(port, '/a/')).toBe('page');
      } finally {
        await site.close();
      }
    });
  });
});
