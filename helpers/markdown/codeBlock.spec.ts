/**
 * This file is part of helpers4.
 * Copyright (C) 2026 baxyz
 * SPDX-License-Identifier: LGPL-3.0-or-later
 */

import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { codeBlock } from './codeBlock';

describe('codeBlock — property-based', () => {
  it('only the last line closes the fence, and the content is kept', () => {
    const code = fc.string({ unit: fc.constantFrom('`', 'a', '\n', ' ') });
    fc.assert(fc.property(code, (text) => {
      const block = codeBlock(text);
      expect(block.endsWith('\n')).toBe(true);
      const lines = block.slice(0, -1).split('\n');
      const fence = lines[0]!;
      const content = lines.slice(1, -1);
      expect(lines.at(-1)).toBe(fence);
      expect(content.some((line) => line.includes(fence))).toBe(false);
      expect(content.join('\n')).toBe(text.replace(/\n$/, ''));
    }));
  });
});
