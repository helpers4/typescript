/**
 * This file is part of helpers4.
 * Copyright (C) 2026 baxyz
 * SPDX-License-Identifier: LGPL-3.0-or-later
 */

import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';

/**
 * A file found by {@link readLicenseFiles}.
 * @since 3.1.13
 */
export interface LicenseFile {
  /** Its path in the folder, with forward slashes, such as `'LICENSE'` or `'LICENSES/MIT.txt'`. */
  name: string;
  /** Its content, with `\n` line endings. */
  text: string;
}

// LICENSE, LICENCE.md, LICENSE-MIT, MIT-LICENSE.txt, COPYING.LESSER, NOTICE, UNLICENSE, COPYRIGHT...
const NAME = /^(?:[a-z\d.-]+-)?(?:(?:un)?licen[cs]e|copying|copyright|notice)s?(?:[-._].+)?$/i;
// ...but not a module that happens to have this name.
const CODE = /\.(?:[cm]?[jt]sx?|json|map|html?|css|rs|py|go|ya?ml|svg|png)$/i;

/**
 * Reads the licence texts a package ships (licence, notice and copyright files, and the `LICENSES`
 * folder of the REUSE convention), to include them in what you distribute, as most licences ask.
 *
 * @param dir - The folder of the package. Its subfolders are not searched, except `LICENSES`.
 * @returns The files sorted by name, or an empty array when the package ships none
 * @throws {Error} (as a rejection) If the folder cannot be read
 * @example
 * await readLicenseFiles('node_modules/typescript')
 * // => [{ name: 'LICENSE.txt', text: 'Apache License...' }]
 * @since 3.1.13
 */
export async function readLicenseFiles(dir: string): Promise<LicenseFile[]> {
  const entries = await readdir(dir, { withFileTypes: true });
  const names = entries.filter((entry) => !entry.isDirectory() && NAME.test(entry.name) && !CODE.test(entry.name)).map(({ name }) => name);
  if (entries.some((entry) => entry.isDirectory() && entry.name === 'LICENSES')) {
    const texts = await readdir(join(dir, 'LICENSES'), { withFileTypes: true });
    names.push(...texts.filter((entry) => !entry.isDirectory()).map(({ name }) => `LICENSES/${name}`));
  }
  return Promise.all(names.toSorted().map(async (name) => {
    const text = await readFile(join(dir, name), 'utf-8');
    return { name, text: text.replace(/^\ufeff/, '').replaceAll('\r\n', '\n') };
  }));
}
