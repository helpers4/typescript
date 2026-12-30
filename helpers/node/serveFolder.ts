/**
 * This file is part of helpers4.
 * Copyright (C) 2026 baxyz
 * SPDX-License-Identifier: LGPL-3.0-or-later
 */

import { readFile, stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { join, resolve, sep } from 'node:path';
import { onAbort } from '../_shared/_onAbort';
import { mediaTypeOfPath } from '../binary/mediaTypeOfPath';
import type { AbortSignalLike } from '../type/AbortSignalLike';

/**
 * An answer made by {@link ServeFolderOptions.respond}.
 * @since 3.1.13
 */
export interface FolderResponse {
  body: string | Uint8Array;
  /** The `Content-Type`. Defaults to HTML. */
  type?: string;
  /** The status code. Defaults to 200. */
  status?: number;
}

/**
 * Options of {@link serveFolder}.
 * @since 3.1.13
 */
export interface ServeFolderOptions {
  /** The port. Defaults to `0`: any free one, see {@link FolderServer.origin}. */
  port?: number;
  /** The address to listen on. Defaults to `'127.0.0.1'`: only this machine. */
  host?: string;
  /** Headers added to every answer, such as `{ 'Access-Control-Allow-Origin': '*' }`. */
  headers?: Readonly<Record<string, string>>;
  /** Answers an address by itself, before the files are searched. `undefined` lets them be. */
  respond?: (url: URL) => FolderResponse | undefined | Promise<FolderResponse | undefined>;
  /** Closes the server once aborted. Aborted before it listens, rejects with `signal.reason`. */
  signal?: AbortSignalLike;
}

/**
 * A server started by {@link serveFolder}.
 * @since 3.1.13
 */
export interface FolderServer {
  /** Its address without a slash at the end, such as `'http://127.0.0.1:41873'`. */
  origin: string;
  /** Closes the server and its open connections. */
  close(): Promise<void>;
}

const TEXT = /^text\/|[/+](?:json|xml)$/;
const HTML = 'text/html; charset=utf-8';

function typeOf(path: string): string {
  const type = mediaTypeOfPath(path) ?? 'application/octet-stream';
  return TEXT.test(type) ? `${type}; charset=utf-8` : type;
}

/** The content of a file, or `undefined` when there is no such file. */
async function readIfFile(path: string): Promise<Uint8Array | undefined> {
  const isFile = await stat(path).then((stats) => stats.isFile(), () => false);
  return isFile ? readFile(path) : undefined;
}

/**
 * Serves the files of a folder over HTTP, for end-to-end tests, a link checker, screenshots or a
 * local preview. It is not made for the internet: it reads whole files in memory, without cache,
 * compression nor partial answers.
 *
 * As a static host does, `/about` gives `about` or `about.html`, `/docs/` gives `docs/index.html`,
 * `/docs` goes to `/docs/` when it is a folder with an index, and a missing page gives the
 * `404.html` of the folder, if it has one, with the status 404. A path cannot lead out of the
 * folder, but symbolic links are followed.
 *
 * @param root - The folder
 * @param options - Port, headers, own answers and cancellation, see {@link ServeFolderOptions}
 * @returns The server, once it listens
 * @throws {Error} (as a rejection) If the port cannot be used
 * @example
 * const site = await serveFolder('dist');
 * await page.goto(`${site.origin}/about`);
 * await site.close();
 * @since 3.1.13
 */
export async function serveFolder(root: string, options: ServeFolderOptions = {}): Promise<FolderServer> {
  const { headers, host = '127.0.0.1', port = 0, respond, signal } = options;
  const folder = resolve(root);

  async function answer(target: string): Promise<FolderResponse & { location?: string }> {
    const url = URL.parse(`http://localhost${target}`);
    let path: string;
    try {
      path = decodeURIComponent(url!.pathname);
    } catch {
      return { body: 'Bad request', status: 400, type: 'text/plain' };
    }
    const own = await respond?.(url!);
    if (own) return own;

    const file = join(folder, path);
    if (file === folder || file.startsWith(folder.endsWith(sep) ? folder : folder + sep)) {
      const isFolder = path.endsWith('/');
      const index = await readIfFile(join(file, 'index.html'));
      if (index && isFolder) return { body: index };
      const exact = isFolder ? undefined : await readIfFile(file);
      if (exact) return { body: exact, type: typeOf(file) };
      const page = isFolder ? undefined : await readIfFile(`${file}.html`);
      if (page) return { body: page };
      // Relative, so that it cannot lead to another host.
      if (index) return { body: '', location: `./${url!.pathname.split('/').pop()!}/${url!.search}`, status: 301 };
    }
    const missing = await readIfFile(join(folder, '404.html'));
    return { body: missing ?? 'Not found', status: 404, type: missing ? HTML : 'text/plain' };
  }

  const server = createServer((request, response) => {
    const isRead = request.method === 'GET' || request.method === 'HEAD';
    const result = isRead ? answer(request.url!) : Promise.resolve({ body: 'Method not allowed', status: 405, type: 'text/plain' });
    void result
      .catch((error: unknown) => ({ body: String(error), status: 500, type: 'text/plain' }))
      .then(({ body, status = 200, type = HTML, ...rest }: Awaited<ReturnType<typeof answer>>) => {
        response.writeHead(status, { 'Cache-Control': 'no-cache', 'Content-Type': type, ...(rest.location && { Location: rest.location }), ...headers });
        response.end(request.method === 'HEAD' ? undefined : body);
      });
  });

  await new Promise<void>((resolveListening, reject) => {
    server.once('error', reject);
    server.listen(port, host, () => {
      server.off('error', reject);
      resolveListening();
    });
  });
  let stopListening: (() => void) | undefined;
  const close = (): Promise<void> => new Promise((resolveClosed) => {
    stopListening?.();
    // An error only says that the server is closed already.
    server.close(() => resolveClosed());
    server.closeAllConnections();
  });
  if (signal?.aborted) {
    await close();
    throw signal.reason;
  }
  stopListening = onAbort(signal, () => void close());
  const address = server.address() as AddressInfo;
  return { close, origin: `http://${address.family === 'IPv6' ? `[${address.address}]` : address.address}:${address.port}` };
}
