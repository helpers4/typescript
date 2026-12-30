/**
 * This file is part of helpers4.
 * Copyright (C) 2026 baxyz
 * SPDX-License-Identifier: LGPL-3.0-or-later
 */

import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { parseFaces } from './parseFaces';

const text = fc.string({ unit: fc.constantFrom('a', 'B', ' ', ';', '}', '{', '/*', '*/', '(', ')', ',', "'", 'url(', 'é'), minLength: 1 })
  .map((value) => `x${value}`);

describe('parseFaces — property-based', () => {
  it('reads back any quoted family and address', () => {
    fc.assert(fc.property(text, text, fc.integer({ min: 1, max: 1000 }), (family, url, weight) => {
      const css = `@font-face { font-family: "${family}"; src: url("${url}"); font-weight: ${weight} }`;
      expect(parseFaces(css)).toMatchObject([{ family, sources: [{ url: url.trim() }], weight }]);
    }));
  });

  it('never throws', () => {
    fc.assert(fc.property(fc.string(), text, (a, b) => {
      expect(Array.isArray(parseFaces(`${a}@font-face{${b}${a}`))).toBe(true);
    }));
  });
});
