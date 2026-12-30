/**
 * This file is part of helpers4.
 * Copyright (C) 2026 baxyz
 * SPDX-License-Identifier: LGPL-3.0-or-later
 */

// @vitest-environment node

import { mkdir, writeFile } from 'node:fs/promises';
import { request } from 'node:http';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { serveFolder } from './serveFolder';
import type { FolderServer, ServeFolderOptions } from './serveFolder';
import { withTempDir } from './withTempDir';

const FILES = {
  'site/about.html': 'about',
  'site/data.json': '{}',
  'site/docs/index.html': 'docs',
  'site/empty/file': 'raw',
  'site/index.html': 'home',
  'site/logo.svg': '<svg/>',
  'site/photo.png': 'png',
  'site/with space.txt': 'space',
  'site2/secret.txt': 'secret',
  'secret.txt': 'secret',
};

// Sends a path as it is: `fetch` would resolve the `..` first.
function get(origin: string, path: string, method = 'GET'): Promise<{ status: number; body: string; headers: Record<string, unknown> }> {
  return new Promise((resolve, reject) => {
    const { hostname, port } = new URL(origin);
    request({ hostname: hostname.replace(/[[\]]/g, ''), method, path, port }, (response) => {
      let body = '';
      response.on('data', (chunk) => (body += String(chunk)));
      response.on('end', () => resolve({ body, headers: response.headers, status: response.statusCode! }));
    }).on('error', reject).end();
  });
}

describe('serveFolder', () => {
  let root: string;
  let site: FolderServer;
  const finished = Promise.withResolvers<void>();
  let removed: Promise<void>;

  beforeAll(async () => {
    const ready = Promise.withResolvers<void>();
    removed = withTempDir('helpers4-test', async (dir) => {
      root = dir;
      await Promise.all(['site/docs', 'site/empty', 'site2'].map((path) => mkdir(join(dir, path), { recursive: true })));
      await Promise.all(Object.entries(FILES).map(([path, text]) => writeFile(join(dir, path), text)));
      ready.resolve();
      await finished.promise;
    });
    await ready.promise;
    site = await serveFolder(join(root, 'site'));
  });

  afterAll(async () => {
    await site.close();
    finished.resolve();
    await removed;
  });

  async function withServer(options: ServeFolderOptions, test: (server: FolderServer) => Promise<void>): Promise<void> {
    const server = await serveFolder(join(root, 'site'), options);
    try {
      await test(server);
    } finally {
      await server.close();
    }
  }

  it.each([
    ['/', 'home', 'text/html; charset=utf-8'],
    ['/index.html', 'home', 'text/html; charset=utf-8'],
    ['/about', 'about', 'text/html; charset=utf-8'],
    ['/about?a=%zz#b', 'about', 'text/html; charset=utf-8'],
    ['/docs/', 'docs', 'text/html; charset=utf-8'],
    ['/data.json', '{}', 'application/json; charset=utf-8'],
    ['/logo.svg', '<svg/>', 'image/svg+xml; charset=utf-8'],
    ['/photo.png', 'png', 'image/png'],
    ['/empty/file', 'raw', 'application/octet-stream'],
    ['/with%20space.txt', 'space', 'text/plain; charset=utf-8'],
  ])('serves %s', async (path, body, type) => {
    const response = await get(site.origin, path);
    expect(response).toMatchObject({ body, headers: { 'cache-control': 'no-cache', 'content-type': type }, status: 200 });
  });

  it('listens on this machine only, on a free port', () => {
    expect(site.origin).toMatch(/^http:\/\/127\.0\.0\.1:\d+$/);
  });

  it('sends a folder to its address with a slash', async () => {
    expect(await get(site.origin, '/docs?a=1')).toMatchObject({ headers: { location: './docs/?a=1' }, status: 301 });
    expect((await get(site.origin, '//docs')).headers.location).toBe('./docs/');
  });

  it.each([
    '/missing', '/empty', '/empty/', '/about/', '/../secret.txt', '/%2e%2e/secret.txt', '/..%2fsecret.txt', '/..%2fsite2/secret.txt',
    '/docs/..%2f..%2fsecret.txt', '/a%00b',
  ])('answers 404 to %s', async (path) => {
    expect(await get(site.origin, path)).toMatchObject({ body: 'Not found', status: 404 });
  });

  it('answers 404 with the page of the folder', async () => {
    await writeFile(join(root, 'site2/404.html'), 'lost');
    const server = await serveFolder(join(root, 'site2'));
    expect(await get(server.origin, '/missing')).toMatchObject({ body: 'lost', headers: { 'content-type': 'text/html; charset=utf-8' }, status: 404 });
    await server.close();
  });

  it('survives a malformed address', async () => {
    expect((await get(site.origin, '/%zz')).status).toBe(400);
    expect((await get(site.origin, ':x')).status).toBe(400);
    expect((await get(site.origin, '/')).status).toBe(200);
  });

  it('only reads', async () => {
    expect(await get(site.origin, '/', 'HEAD')).toMatchObject({ body: '', status: 200 });
    expect((await get(site.origin, '/', 'POST')).status).toBe(405);
  });

  it('adds the headers and the own answers', async () => {
    await withServer({
      headers: { 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'max-age=1' },
      respond: async ({ pathname, searchParams }) => {
        if (pathname === '/') return { body: `page ${searchParams.get('q')}` };
        if (pathname === '/api') return { body: '{}', status: 201, type: 'application/json' };
        if (pathname === '/broken') throw new Error('boom');
        return undefined;
      },
    }, async ({ origin }) => {
      const page = await get(origin, '/?q=1');
      expect(page).toMatchObject({ body: 'page 1', headers: { 'access-control-allow-origin': '*', 'cache-control': 'max-age=1' }, status: 200 });
      expect(await get(origin, '/api')).toMatchObject({ headers: { 'content-type': 'application/json' }, status: 201 });
      expect(await get(origin, '/about')).toMatchObject({ body: 'about', headers: { 'access-control-allow-origin': '*' } });
      expect(await get(origin, '/broken')).toMatchObject({ body: 'Error: boom', status: 500 });
    });
  });

  it('serves the root of the disk', async () => {
    const server = await serveFolder('/');
    expect((await get(server.origin, `${root}/secret.txt`)).body).toBe('secret');
    await server.close();
  });

  it('writes an IPv6 address in brackets', async (context) => {
    const server = await serveFolder(root, { host: '::1' }).catch(() => context.skip('no IPv6 on this machine'));
    expect(server.origin).toMatch(/^http:\/\/\[::1\]:\d+$/);
    await server.close();
  });

  it('rejects when the port is taken', async () => {
    await expect(serveFolder(root, { port: Number(new URL(site.origin).port) })).rejects.toThrow('EADDRINUSE');
  });

  it('closes, more than once if asked, even with a connection left open', async () => {
    const server = await serveFolder(join(root, 'site'));
    await fetch(server.origin);
    await server.close();
    await server.close();
    await expect(get(server.origin, '/')).rejects.toThrow();
  });

  it('closes when the signal aborts', async () => {
    const controller = new AbortController();
    const server = await serveFolder(join(root, 'site'), { signal: controller.signal });
    controller.abort();
    await expect(get(server.origin, '/')).rejects.toThrow();
    await expect(serveFolder(root, { signal: AbortSignal.abort(new Error('late')) })).rejects.toThrow('late');
  });
});
