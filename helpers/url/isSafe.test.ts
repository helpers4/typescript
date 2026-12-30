/**
 * This file is part of helpers4.
 * Copyright (C) 2026 baxyz
 * SPDX-License-Identifier: LGPL-3.0-or-later
 */

import { describe, expect, it } from 'vitest';
import { isSafe } from './isSafe';

describe('isSafe', () => {
  it.each(['http://a.b', 'HTTPS://a.b', 'mailto:me@a.b', 'tel:+33100000000', 'ht\ttps://a.b'])('accepts the scheme of %j', (url) => {
    expect(isSafe(url)).toBe(true);
  });

  it.each(['', '/a', 'a/b', '?q=a:b', '#a:b', '//a.b', '1a:b', ':x', 'é:b', 'a b:c'])('accepts %j, which has no scheme', (url) => {
    expect(isSafe(url)).toBe(true);
  });

  it.each([
    'javascript:alert(1)',
    'JavaScript:alert(1)',
    '\u0001 javascript:alert(1)',
    'java\r\nscript:alert(1)',
    'javascript\t:alert(1)',
    '\n \tjavascript:alert(1)',
    'data:text/html,x',
    'file:///etc/passwd',
    'blob:https://a.b/1',
    'a+b-c.1:x',
    'localhost:3000',
  ])('refuses %j', (url) => {
    expect(isSafe(url)).toBe(false);
  });

  it('takes other schemes', () => {
    expect(isSafe('ftp://a.b', ['ftp'])).toBe(true);
    expect(isSafe('https://a.b', ['ftp'])).toBe(false);
    expect(isSafe('/a', [])).toBe(true);
  });
});
