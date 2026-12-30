/**
 * This file is part of helpers4.
 * Copyright (C) 2026 baxyz
 * SPDX-License-Identifier: LGPL-3.0-or-later
 */

import { test } from 'vitest';
import { parseFaces } from '@helpers4/font';
import { RUN, consume } from '../../scripts/bench';

const RULE = `/* latin */
@font-face {
  font-family: 'Inter';
  font-style: normal;
  font-weight: 100 900;
  src: url(https://fonts.example.com/inter.woff2) format('woff2');
  unicode-range: U+0000-00FF, U+0131, U+0152-0153;
}
`;
const SHEET = RULE.repeat(200);
const EMBEDDED = RULE.replace('https://fonts.example.com/inter.woff2', `data:font/woff2;base64,${'A'.repeat(1_000_000)}`);

test('parseFaces', async ({ bench }) => {
  await bench.compare(
    bench('one rule', () => {
      consume(parseFaces(RULE));
    }),
    bench('a sheet of 200 rules', () => {
      consume(parseFaces(SHEET));
    }),
    bench('a font of 1 MB in a data: URL', () => {
      consume(parseFaces(EMBEDDED));
    }),
    RUN,
  );
});
