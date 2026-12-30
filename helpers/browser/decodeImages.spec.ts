/**
 * This file is part of helpers4.
 * Copyright (C) 2026 baxyz
 * SPDX-License-Identifier: LGPL-3.0-or-later
 */

import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { decodeImages } from './decodeImages';

describe('decodeImages — property-based', () => {
  it('waits for every image, never rejects, and says whether all are decoded', async () => {
    await fc.assert(fc.asyncProperty(fc.array(fc.boolean(), { maxLength: 10 }), async (broken) => {
      let settled = 0;
      const root = document.createElement('div');
      root.append(...broken.map((isBroken) => {
        const image = document.createElement('img');
        image.decode = async () => {
          await Promise.resolve();
          settled++;
          if (isBroken) throw new Error('broken');
        };
        return image;
      }));
      expect(await decodeImages(root)).toBe(!broken.includes(true));
      expect(settled).toBe(broken.length);
    }));
  });
});
