/**
 * This file is part of helpers4.
 * Copyright (C) 2026 baxyz
 * SPDX-License-Identifier: LGPL-3.0-or-later
 */

import type { HelperExamples } from '../../scripts/examples/types';
import { parseFaces } from './parseFaces';
import { pickClosest } from './pickClosest';

const css = `@font-face { font-family: "Inter"; font-weight: 400; src: url(regular.woff2) format("woff2") }
@font-face { font-family: "Inter"; font-weight: 700; src: url(bold.woff2) format("woff2") }`;

const examples: HelperExamples = {
  helper: 'parseFaces',
  category: 'font',
  examples: [
    {
      title: 'List the font files of a stylesheet',
      description: 'Resolve each address on the address of the stylesheet to download it.',
      code: `parseFaces(css).flatMap((face) => face.sources.map(({ url }) => new URL(url, 'https://example.com/css/fonts.css').href))
// => ['https://example.com/css/regular.woff2', 'https://example.com/css/bold.woff2']`,
      assert: () => {
        const urls = parseFaces(css).flatMap((face) => face.sources.map(({ url }) => new URL(url, 'https://example.com/css/fonts.css').href));
        if (urls.join() !== 'https://example.com/css/regular.woff2,https://example.com/css/bold.woff2') throw new Error(`Unexpected files: ${urls.join()}`);
      },
    },
    {
      title: 'Choose the file for a weight',
      description: 'The rules can be given to pickClosest as they are.',
      code: `pickClosest(parseFaces(css), { weight: 600 })?.sources[0].url // => 'bold.woff2'`,
      assert: () => {
        const url = pickClosest(parseFaces(css), { weight: 600 })?.sources[0]?.url;
        if (url !== 'bold.woff2') throw new Error(`Unexpected file: ${url}`);
      },
    },
  ],
};

export default examples;
