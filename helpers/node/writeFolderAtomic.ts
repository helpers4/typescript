/**
 * This file is part of helpers4.
 * Copyright (C) 2026 baxyz
 * SPDX-License-Identifier: LGPL-3.0-or-later
 */

import { randomUUID } from 'node:crypto';
import { access, mkdir, rename, rm, writeFile } from 'node:fs/promises';
import { dirname, isAbsolute, join, normalize, resolve, sep } from 'node:path';
import { parallelSettle } from '../promise/parallelSettle';

/**
 * Options of {@link writeFolderAtomic}.
 * @since 3.1.13
 */
export interface WriteFolderAtomicOptions {
  /** Replaces the folder if it already exists, instead of leaving it as it is. Defaults to `false`. */
  overwrite?: boolean;
}

// A large folder written all at once would need more open files than the system allows.
const CONCURRENCY = 16;

/** The path of a file inside `root`, refusing a name that leads out of it. */
function pathInside(root: string, name: string): string {
  const path = normalize(name);
  if (isAbsolute(path) || path === '.' || path === '..' || path.startsWith(`..${sep}`)) {
    throw new RangeError(`Not a path inside the folder: ${JSON.stringify(name)}`);
  }
  return join(root, path);
}

const exists = (path: string): Promise<boolean> => access(path).then(() => true, () => false);

/**
 * Writes a whole folder in one step: the files are written aside, next to it, then the folder is
 * moved into place. A program that is stopped half-way, or two that write the same folder at once,
 * never leave it with some of its files missing. Made for caches and generated output.
 *
 * With `overwrite`, the old folder is moved away just before the new one takes its place, and is
 * put back if that fails: for that instant, there is no folder.
 *
 * @param dir - The folder to create. Its parents are created too.
 * @param files - The files, by path inside the folder (a `Map`, or `Object.entries(...)`)
 * @param options - See {@link WriteFolderAtomicOptions}
 * @returns `true` if the folder was written, `false` if it already existed with files in it and was
 *   left as it is
 * @throws {RangeError} (as a rejection) If a path is absolute or leads out of the folder; nothing is written
 * @example
 * const files = new Map([['index.json', '{}'], ['layers/0.svg', '<svg/>']]);
 * await writeFolderAtomic('cache/3f2a', files); // => true
 * await writeFolderAtomic('cache/3f2a', files); // => false, it is there already
 * @since 3.1.13
 */
export async function writeFolderAtomic(
  dir: string,
  files: Iterable<readonly [path: string, content: string | Uint8Array]>,
  options: WriteFolderAtomicOptions = {},
): Promise<boolean> {
  const target = resolve(dir);
  const aside = `${target}.${randomUUID()}.tmp`;
  const old = `${aside}.old`;
  const paths = [...files].map(([name, content]) => [pathInside(aside, name), content] as const);
  try {
    await mkdir(aside, { recursive: true });
    // Every write is waited for, even after one failed: none may still run when the folder is removed.
    const { rejected } = await parallelSettle(paths.map(([path, content]) => async () => {
      await mkdir(dirname(path), { recursive: true });
      await writeFile(path, content);
    }), CONCURRENCY);
    if (rejected.length > 0) throw rejected[0];
    const replaced = options.overwrite === true && (await exists(target));
    if (replaced) await rename(target, old);
    try {
      await rename(aside, target);
      return true;
    } catch (error) {
      if (replaced) await rename(old, target);
      else if (await exists(target)) return false;
      throw error;
    }
  } finally {
    await Promise.all([aside, old].map((path) => rm(path, { force: true, recursive: true })));
  }
}
