/**
 * This file is part of helpers4.
 * Copyright (C) 2026 baxyz
 * SPDX-License-Identifier: LGPL-3.0-or-later
 */

import { describe, expect, it } from 'vitest';
import { parseFaces } from './parseFaces';

const face = (declarations: string) => parseFaces(`@font-face { font-family: A; src: url(a.woff2); ${declarations} }`)[0]!;

describe('parseFaces', () => {
  it('reads a rule, with the initial values of CSS for what it does not say', () => {
    expect(face('')).toEqual({ family: 'A', sources: [{ url: 'a.woff2' }], stretch: 100, style: 'normal', weight: 400 });
  });

  it('reads the sheets of Google Fonts', () => {
    const css = `/* cyrillic */
@font-face {
  font-family: 'Open Sans';
  font-style: italic;
  font-weight: 300 800;
  font-stretch: 75% 100%;
  font-display: swap;
  src: url(https://fonts.gstatic.com/s/a.woff2) format('woff2');
  unicode-range: U+0301, U+0400-045F, U+4??;
}
/* latin */
@font-face{font-family:'Open Sans';src:url(https://fonts.gstatic.com/s/b.woff2) format('woff2')}`;
    expect(parseFaces(css)).toEqual([
      {
        family: 'Open Sans',
        maxStretch: 100,
        maxWeight: 800,
        sources: [{ format: 'woff2', url: 'https://fonts.gstatic.com/s/a.woff2' }],
        stretch: 75,
        style: 'italic',
        unicodeRange: [[0x301, 0x301], [0x400, 0x45f], [0x400, 0x4ff]],
        weight: 300,
      },
      {
        family: 'Open Sans',
        sources: [{ format: 'woff2', url: 'https://fonts.gstatic.com/s/b.woff2' }],
        stretch: 100,
        style: 'normal',
        weight: 400,
      },
    ]);
  });

  it.each([
    ['bold', 700, undefined],
    ['NORMAL', 400, undefined],
    ['550', 550, undefined],
    ['900 100', 100, 900],
    ['normal bold', 400, 700],
    ['bolder', 400, undefined],
    ['100 200 300', 400, undefined],
    ['0', 400, undefined],
  ])('reads font-weight: %s', (value, weight, maxWeight) => {
    const rule = face(`font-weight: ${value}`);
    expect([rule.weight, rule.maxWeight]).toEqual([weight, maxWeight]);
  });

  it.each([
    ['condensed', 75, undefined],
    ['62.5%', 62.5, undefined],
    ['50% 200%', 50, 200],
    ['%', 100, undefined],
    ['75', 100, undefined],
    ['constructor', 100, undefined],
  ])('reads font-stretch: %s', (value, stretch, maxStretch) => {
    const rule = face(`font-stretch: ${value}`);
    expect([rule.stretch, rule.maxStretch]).toEqual([stretch, maxStretch]);
    expect(face(`font-width: ${value}`)).toEqual(rule);
  });

  it.each([['italic', 'italic'], ['Oblique 10deg 20deg', 'oblique'], ['normal', 'normal'], ['italics', 'normal']])(
    'reads font-style: %s',
    (value, style) => {
      expect(face(`font-style: ${value}`).style).toBe(style);
    },
  );

  it('reads every form of source, in order, and the last src', () => {
    const rule = face(`src: url('old.eot'); src: local("A; }"), url( "a b(1).woff2" )format( woff2 ), URL( c.woff ) format("WOFF"),
      url('d\\'.ttf')`);
    expect(rule.sources).toEqual([
      { format: 'woff2', url: 'a b(1).woff2' },
      { format: 'woff', url: 'c.woff' },
      { url: "d'.ttf" },
    ]);
  });

  it('keeps data: files whole, quoted or not', () => {
    const data = 'data:font/woff2;charset=utf-8;base64,d09GMg//+A==';
    expect(face(`src: url(${data}) format("woff2"); font-weight: 700`)).toMatchObject({ sources: [{ url: data }], weight: 700 });
    expect(face(`src: url("${data}")`).sources).toEqual([{ url: data }]);
  });

  it('ignores comments, but not what looks like one in a string', () => {
    const css = `/* @font-face { font-family: Old; src: url(old.woff2) } */
      @font-face/**/{ font-family: "A /* B */"; font-weight:/* bold */500; src: url("a/*.woff2") }`;
    expect(parseFaces(css)).toMatchObject([{ family: 'A /* B */', sources: [{ url: 'a/*.woff2' }], weight: 500 }]);
  });

  it('does not take the name of a local font for a file', () => {
    expect(face(`src: local("url(x.woff2)"), url(a.woff2) tech(color-COLRv1), url("b.woff") format("woff") tech(variations)`).sources).toEqual([
      { url: 'a.woff2' },
      { format: 'woff', url: 'b.woff' },
    ]);
  });

  it('reads escapes', () => {
    expect(face(String.raw`font-family: "\41 \"\
B\0\110000"`).family).toBe('A"B\ufffd\ufffd');
    expect(face(String.raw`font-family: Font\ Awesome`).family).toBe('Font Awesome');
  });

  it('finds rules among others and inside conditions', () => {
    const css = `@import "x.css"; a { src: url(no.png); font-family: No }
      @media (width > 1px) { b { color: red } @font-face { font-family: A; src: url(a) } }
      @font-face { font-family: B; src: url(b) }`;
    expect(parseFaces(css).map(({ family }) => family)).toEqual(['A', 'B']);
  });

  it('leaves out a rule without a family or a file', () => {
    expect(parseFaces('@font-face { src: url(a) } @font-face { font-family: A; src: local(A) } @font-face { }')).toEqual([]);
    expect(parseFaces('')).toEqual([]);
  });

  it('leaves out ranges that make no sense', () => {
    expect(face('unicode-range: U+9-1, U+, U+20').unicodeRange).toEqual([[0x20, 0x20]]);
    expect(face('unicode-range: all').unicodeRange).toBeUndefined();
  });

  it.each(['url(', '"', "url('", '/*', '{', '@font-face{', 'u', 'u+', ',', '\\'])('reads very long or unfinished sheets of %j in linear time', (text) => {
    const long = text.repeat(100_000);
    const start = performance.now();
    parseFaces(long);
    parseFaces(`@font-face { font-family: "${long}"; src: ${long}; unicode-range: ${long} }`);
    // About 50 ms; a quadratic reading takes minutes.
    expect(performance.now() - start).toBeLessThan(5000);
  });
});
