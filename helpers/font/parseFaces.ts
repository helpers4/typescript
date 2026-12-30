/**
 * This file is part of helpers4.
 * Copyright (C) 2026 baxyz
 * SPDX-License-Identifier: LGPL-3.0-or-later
 */

import type { FontFaceDescriptor } from './pickClosest';

/**
 * A file listed by the `src` of a `@font-face` rule.
 * @since 3.1.13
 */
export interface FontFaceSource {
  /** The address as written, relative to the stylesheet, or a `data:` URL. */
  url: string;
  /** The `format()` hint in lower case, such as `'woff2'`, when there is one. */
  format?: string;
}

/**
 * A `@font-face` rule. Its weight, style and stretch are the ones {@link pickClosest} compares.
 * @since 3.1.13
 */
export interface FontFaceRule extends FontFaceDescriptor {
  /** The `font-family`, without quotes. */
  family: string;
  /** The weight, or the lightest one of a variable font. */
  weight: number;
  /** The boldest weight of a variable font (`font-weight: 100 900`). */
  maxWeight?: number;
  style: 'normal' | 'italic' | 'oblique';
  /** The stretch as a percentage, or the narrowest one of a variable font. */
  stretch: number;
  /** The widest stretch of a variable font (`font-stretch: 75% 125%`). */
  maxStretch?: number;
  /** The files, in the order a browser tries them. `local()` fonts are left out. */
  sources: FontFaceSource[];
  /** The code points the files cover, as `[first, last]` pairs. Without it, any. */
  unicodeRange?: [first: number, last: number][];
}

// A string, an unquoted url(), a comment, a separator, or a run of anything else. An unfinished one
// goes on to the end, as in CSS.
const TOKEN = /"(?:\\[\s\S]|[^"\\])*"?|'(?:\\[\s\S]|[^'\\])*'?|url\(\s*[^"'\s)][^)]*\)?|\/\*[\s\S]*?(?:\*\/|$)|[{};,]|[^"'{};,/u]+|[\s\S]/gi;
const WEIGHTS: Readonly<Record<string, number>> = { bold: 700, normal: 400 };
const STRETCHES: Readonly<Record<string, number>> = {
  condensed: 75,
  expanded: 125,
  'extra-condensed': 62.5,
  'extra-expanded': 150,
  normal: 100,
  'semi-condensed': 87.5,
  'semi-expanded': 112.5,
  'ultra-condensed': 50,
  'ultra-expanded': 200,
};

const isString = (token: string): boolean => token.startsWith('"') || token.startsWith("'");

function unescape(text: string): string {
  return text.replace(/\\(?:([\da-f]{1,6})\s?|([\s\S]))/gi, (_, hex: string | undefined, char: string) => {
    const code = Number.parseInt(hex ?? '', 16);
    if (hex === undefined) return char === '\n' ? '' : char;
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '\ufffd';
  });
}

/** Reads one item of a `src` list: a file and the format it announces, or a `local()` font. */
function parseSource(tokens: readonly string[]): FontFaceSource | undefined {
  let url = '';
  let format = '';
  // What comes before the next string: it says which function the string is given to.
  let text = '';
  const readText = (): string => {
    const lower = text.trimEnd().toLowerCase();
    format ||= /\bformat\(\s*([\w-]+)/.exec(lower)?.[1] ?? '';
    text = '';
    return lower;
  };
  for (const token of tokens) {
    if (isString(token)) {
      const before = readText();
      const value = unescape(token.slice(1, -1));
      if (before.endsWith('url(')) url = value.trim();
      else if (before.endsWith('format(')) format = value.toLowerCase();
    } else if (/^url\(./is.test(token)) url = unescape(token.slice(4, -1).trim());
    else text += token;
  }
  readText();
  if (url === '') return undefined;
  return format === '' ? { url } : { format, url };
}

function parseSources(src: string): FontFaceSource[] {
  const items: string[][] = [[]];
  for (const [token] of src.matchAll(TOKEN)) {
    if (token === ',') items.push([]);
    else items.at(-1)!.push(token);
  }
  return items.map(parseSource).filter((source) => source !== undefined);
}

/** One or two values, as numbers or as one of `names`. Anything else is the value of `normal`. */
function parseRange(text: string, names: Readonly<Record<string, number>>, unit: string): [number, number] {
  const values = text.toLowerCase().split(/\s+/).map((word) => {
    if (Object.hasOwn(names, word)) return names[word]!;
    return word.endsWith(unit) && word !== unit ? Number(word.slice(0, word.length - unit.length)) : Number.NaN;
  });
  const valid = values.length <= 2 && values.every((value) => value > 0);
  return valid ? [Math.min(...values), Math.max(...values)] : [names.normal!, names.normal!];
}

function parseUnicodeRange(text: string): [number, number][] {
  return [...text.matchAll(/u\+([\da-f]{0,6}\?{0,6})(?:-([\da-f]{1,6}))?/gi)]
    .map(([, first, last]): [number, number] => [
      Number.parseInt(first!.replaceAll('?', '0'), 16),
      Number.parseInt(last ?? first!.replaceAll('?', 'f'), 16),
    ])
    .filter(([first, last]) => first <= last);
}

function toRule(declarations: ReadonlyMap<string, string>): FontFaceRule | undefined {
  const read = (name: string): string => declarations.get(name) ?? '';
  const name = read('font-family');
  const family = unescape(isString(name) ? name.slice(1, -1) : name);
  const sources = parseSources(read('src'));
  if (family === '' || sources.length === 0) return undefined;

  const [weight, maxWeight] = parseRange(read('font-weight'), WEIGHTS, '');
  const [stretch, maxStretch] = parseRange(read('font-stretch') || read('font-width'), STRETCHES, '%');
  const style = /^(?:italic|oblique)\b/.exec(read('font-style').toLowerCase())?.[0] as 'italic' | 'oblique' | undefined;
  const unicodeRange = parseUnicodeRange(read('unicode-range'));
  return {
    family,
    sources,
    stretch,
    style: style ?? 'normal',
    weight,
    ...(maxWeight > weight && { maxWeight }),
    ...(maxStretch > stretch && { maxStretch }),
    ...(unicodeRange.length > 0 && { unicodeRange }),
  };
}

/**
 * Reads the `@font-face` rules of a stylesheet, without a browser: to download the fonts of a
 * Google Fonts sheet, embed them in an SVG or a PDF, or choose a file with {@link pickClosest}.
 *
 * It reads quoted and unquoted names, `data:` files, variable fonts, `unicode-range`, and rules
 * inside `@media` or `@supports` (whose condition is not evaluated). As in a browser, a rule without
 * a family or without a file is left out, and the last of two same declarations wins.
 *
 * @param css - The stylesheet. `@import` rules are not followed.
 * @returns The rules, in their order. The addresses are as written: resolve them on the address of the
 *   stylesheet with `new URL(source.url, cssUrl)`.
 * @example
 * parseFaces(`@font-face {
 *   font-family: "Inter";
 *   font-weight: 100 900;
 *   src: url(inter.woff2) format("woff2");
 * }`)
 * // => [{ family: 'Inter', weight: 100, maxWeight: 900, style: 'normal', stretch: 100,
 * //      sources: [{ url: 'inter.woff2', format: 'woff2' }] }]
 * @since 3.1.13
 */
export function parseFaces(css: string): FontFaceRule[] {
  const rules: FontFaceRule[] = [];
  let declarations: Map<string, string> | undefined;
  let text = '';
  const declare = (): void => {
    const colon = text.indexOf(':');
    if (colon > 0) declarations?.set(text.slice(0, colon).trim().toLowerCase(), text.slice(colon + 1).trim());
    text = '';
  };
  for (const [token] of css.matchAll(TOKEN)) {
    if (token.startsWith('/*')) text += ' ';
    else if (token === ';') declare();
    else if (token === '{') {
      declarations = /^@font-face$/i.test(text.trim()) ? new Map() : undefined;
      text = '';
    } else if (token === '}') {
      declare();
      const rule = declarations && toRule(declarations);
      if (rule) rules.push(rule);
      declarations = undefined;
    } else text += token;
  }
  return rules;
}
