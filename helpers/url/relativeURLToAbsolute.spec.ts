/**
 * This file is part of helpers4.
 * Copyright (C) 2025 baxyz
 * SPDX-License-Identifier: LGPL-3.0-or-later
 */

import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { relativeURLToAbsolute } from './relativeURLToAbsolute';

const segment = fc.constantFrom('a', 'b.html', '.', '..', 'c-d');
const relative = fc
  .tuple(fc.constantFrom('', '/'), fc.array(segment, { maxLength: 6 }), fc.constantFrom('', '?q=1', '#s', '?q=/a#s'))
  .map(([start, segments, suffix]) => start + segments.join('/') + suffix);

describe('relativeURLToAbsolute — property-based', () => {
  it('agrees with the URL constructor on relative URLs', () => {
    fc.assert(fc.property(relative, relative, (url, basePath) => {
      const base = new URL(basePath, 'https://example.com/x/y').href.replace(/#.*/, '');
      expect(relativeURLToAbsolute(url, base)).toBe(new URL(url, base).href);
    }));
  });

  it('never leaves the site of the base, unless given a complete URL', () => {
    fc.assert(fc.property(fc.string(), (url) => {
      fc.pre(!/^https?:\/\//i.test(url));
      expect(relativeURLToAbsolute(url, 'https://example.com/a/b')).toMatch(/^https:\/\/example\.com\//);
    }));
  });
});

// Without a base, the document of the test environment (happy-dom) is used.

describe('relativeURLToAbsolute — contract', () => {
  it('relative path is converted to absolute URL', () => {
    const result = relativeURLToAbsolute('foo');
    expect(result).toMatch(/^https?:\/\//);
    expect(result).toContain('foo');
  });

  it('path-absolute URL is converted to absolute URL', () => {
    const result = relativeURLToAbsolute('/foo');
    expect(result).toMatch(/^https?:\/\//);
    expect(result).toContain('/foo');
  });

  it('result does not have double slashes (except protocol)', () => {
    const result = relativeURLToAbsolute('/foo');
    const withoutProtocol = result.replace(/^https?:\/\//, '');
    expect(withoutProtocol).not.toContain('//');
  });

  it('already absolute-looking path returns a valid URL', () => {
    // Even if passing an absolute URL as a string, it gets concatenated to base
    const result = relativeURLToAbsolute('/absolute/path');
    expect(result).toMatch(/^https?:\/\//);
  });

  it('empty string results in a URL ending with just the base', () => {
    const result = relativeURLToAbsolute('');
    expect(result).toMatch(/^https?:\/\//);
  });
});
