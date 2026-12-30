/**
 * This file is part of helpers4.
 * Copyright (C) 2026 baxyz
 * SPDX-License-Identifier: LGPL-3.0-or-later
 */

const DEFAULT_SCHEMES = ['http', 'https', 'mailto', 'tel'] as const;

/**
 * Whether an untrusted link may be followed: its scheme is one of `schemes`, or it has none (a
 * path, a query or an anchor, which stays on the scheme of the page). Use it before putting a link
 * from a user, a file or an API in an `href` or in `window.open`, where `javascript:` runs code.
 *
 * The scheme is read as a browser reads it, whatever hides it: it ignores spaces and control
 * characters around the link, and tabs and line breaks anywhere in it. Only the scheme is judged,
 * not where the link goes (see {@link isExternal}).
 *
 * It uses no `URL` global, so it runs on every runtime. To resolve a safe link, use
 * `new URL(link, base)`.
 *
 * @param url - The link, as written in the untrusted source
 * @param schemes - The schemes to accept, in lower case and without the colon. Defaults to `http`,
 *   `https`, `mailto` and `tel`.
 * @returns `true` if the link has an accepted scheme or none. `localhost:3000` has the scheme
 *   `localhost`, for a browser too.
 * @example
 * isSafe('https://example.com')       // => true
 * isSafe('/about?tab=1#team')         // => true
 * isSafe('javascript:alert(1)')       // => false
 * isSafe(' java\nscript:alert(1)')    // => false
 * isSafe('ftp://example.com', ['ftp']) // => true
 * @since 3.1.13
 */
export function isSafe(url: string, schemes: readonly string[] = DEFAULT_SCHEMES): boolean {
  // What a browser drops: control characters and spaces at the start, tabs and line breaks anywhere.
  let start = 0;
  while (url.charCodeAt(start) <= 0x20) start++;
  const scheme = /^([a-z][a-z\d+.-]*):/i.exec(url.slice(start).replace(/[\t\r\n]/g, ''))?.[1];
  return scheme === undefined || schemes.includes(scheme.toLowerCase());
}
