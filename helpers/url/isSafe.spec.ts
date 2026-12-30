/**
 * This file is part of helpers4.
 * Copyright (C) 2026 baxyz
 * SPDX-License-Identifier: LGPL-3.0-or-later
 */

import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { isSafe } from './isSafe';

const noise = fc.string({ unit: fc.constantFrom('\t', '\r', '\n'), maxLength: 3 });
const before = fc.string({ unit: fc.constantFrom('\0', '\u0001', '\u001f', ' ', '\t', '\n'), maxLength: 4 });

describe('isSafe — property-based', () => {
  it('spaces, tabs and line breaks hide nothing', () => {
    fc.assert(fc.property(fc.nat({ max: 10 }), noise, before, (at, hidden, start) => {
      const url = `${start}${'javascript:x'.slice(0, at)}${hidden}${'javascript:x'.slice(at)}`;
      expect(new URL(url, 'https://example.com').protocol).toBe('javascript:');
      expect(isSafe(url)).toBe(false);
    }));
  });

  it('a link it accepts never resolves to another scheme', () => {
    const text = fc.string({ unit: fc.constantFrom('a', 'J', ':', '/', '\\', '.', ' ', '\t', '\n', '\0', '1', '+', '#', '?') });
    fc.assert(fc.property(text, (url) => {
      const resolved = URL.parse(url, 'https://example.com/a/b');
      if (resolved && isSafe(url)) expect(resolved.protocol).toBe('https:');
    }), { numRuns: 2000 });
  });
});
