/**
 * This file is part of helpers4.
 * Copyright (C) 2025 baxyz
 * SPDX-License-Identifier: LGPL-3.0-or-later
 */

/*
 * This program is under the terms of the GNU Lesser General Public License version 3
 * The full license information can be found in LICENSE in the root directory of this project.
 */

// The origin (scheme and authority) of a URL, its path and its query. A base without an origin is
// read as a path.
const BASE = /^([a-z][a-z\d+.-]*:\/\/[^/?#]*)?([^?#]*)(\?[^#]*)?/i;

// Applies the `.` and `..` segments of an absolute path (RFC 3986, 5.2.4).
function removeDotSegments(path: string): string {
    const segments = path.split("/").slice(1);
    const last = segments.at(-1);
    const kept: string[] = [];
    for (const segment of segments) {
        if (segment === "..") kept.pop();
        else if (segment !== ".") kept.push(segment);
    }
    // `a/..` and `a/.` name a folder: they keep the slash at the end.
    if (last === "." || last === "..") kept.push("");
    return `/${kept.join("/")}`;
}

/**
 * Converts a relative URL to an absolute URL, using `base` when given, or else the current
 * document base URI (and the window origin when the document has none).
 *
 * It is resolved as a browser resolves a link on the page `base`: `x` is next to the page, `/x` at
 * the root of the site, `../x` one folder up, `?q` and `#a` on the page itself. To keep a prefix,
 * end the base with a slash and start the URL without one: `users` on `https://example.com/api/`.
 *
 * Unlike `new URL(url, base)`, the result stays on the site of the base, unless the URL is a
 * complete `http(s)://` one, which is returned as it is: `//host/x` and `javascript:x` are read as
 * paths, and duplicate slashes in the path are removed.
 *
 * Works outside a browser as long as `base` is passed; without `base` and without a document it
 * throws a `TypeError`, since there is nothing to resolve against.
 *
 * @param relativeUrl - The relative URL to convert
 * @param base - The URL to resolve against. Defaults to the document base URI.
 * @returns The absolute URL
 * @throws {TypeError} If there is no `base` and no document
 * @example
 * relativeURLToAbsolute('/api/data', 'https://example.com') // => 'https://example.com/api/data'
 * relativeURLToAbsolute('b.html', 'https://example.com/docs/a.html') // => 'https://example.com/docs/b.html'
 * relativeURLToAbsolute('?page=2', 'https://example.com/list?page=1') // => 'https://example.com/list?page=2'
 * @since 1.0.0
 */
export function relativeURLToAbsolute(relativeUrl: string, base?: string): string {
    const root = base ?? globalThis.document?.baseURI ?? globalThis.window?.location?.origin;
    if (root === undefined) {
        throw new TypeError("relativeURLToAbsolute needs a base: pass one, or call it where there is a document");
    }
    if (/^https?:\/\//i.test(relativeUrl)) return relativeUrl;

    const [, origin = "", basePath, baseQuery = ""] = BASE.exec(root)!; // every part is optional: it always matches
    const suffixStart = relativeUrl.search(/[?#]/);
    const path = suffixStart < 0 ? relativeUrl : relativeUrl.slice(0, suffixStart);
    const suffix = suffixStart < 0 ? "" : relativeUrl.slice(suffixStart);
    if (path === "") return origin + basePath + (suffix.startsWith("?") ? "" : baseQuery) + suffix;

    const folder = path.startsWith("/") ? "" : basePath!.slice(0, basePath!.lastIndexOf("/") + 1);
    return origin + removeDotSegments(`/${folder}${path}`.replace(/\/{2,}/g, "/")) + suffix;
}
