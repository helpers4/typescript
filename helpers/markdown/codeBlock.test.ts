/**
 * This file is part of helpers4.
 * Copyright (C) 2026 baxyz
 * SPDX-License-Identifier: LGPL-3.0-or-later
 */

import { describe, expect, it } from 'vitest';
import { codeBlock } from './codeBlock';

describe('codeBlock', () => {
  it('fences the code with its language', () => {
    expect(codeBlock('a\nb', 'ts')).toBe('```ts\na\nb\n```\n');
    expect(codeBlock('a')).toBe('```\na\n```\n');
  });

  it('uses a fence longer than the longest run of backticks', () => {
    expect(codeBlock('a `b` ``c``')).toBe('```\na `b` ``c``\n```\n');
    expect(codeBlock('```')).toBe('````\n```\n````\n');
    expect(codeBlock('````` and ```')).toBe('``````\n````` and ```\n``````\n');
  });

  it('does not double the last line break', () => {
    expect(codeBlock('a\n')).toBe('```\na\n```\n');
    expect(codeBlock('a\n\n')).toBe('```\na\n\n```\n');
    expect(codeBlock('')).toBe('```\n```\n');
  });

  it('keeps the language from ending the fence', () => {
    expect(codeBlock('a', ' ts`\r\nx ')).toBe('```tsx\na\n```\n');
  });

  it('takes a text with very many runs of backticks', () => {
    expect(codeBlock('```\n'.repeat(200_000)).startsWith('````\n')).toBe(true);
  });
});
