/**
 * This file is part of helpers4.
 * Copyright (C) 2026 baxyz
 * SPDX-License-Identifier: LGPL-3.0-or-later
 */

/**
 * Writes a text as a fenced Markdown code block that the text itself cannot close: the fence is
 * longer than any run of backticks it holds. Use it for logs, generated code or a diff in a
 * comment, a release note or a prompt.
 *
 * @param code - The content, shown as it is. One line break at its end is not doubled.
 * @param language - The language after the opening fence, a single word (`'ts'`, `'json'`): spaces
 *   and backticks are left out
 * @returns The block, ending with a line break
 * @example
 * codeBlock('const a = 1;', 'ts')
 * // => '```ts\nconst a = 1;\n```\n'
 * @example
 * codeBlock('```\nnested\n```')
 * // => '````\n```\nnested\n```\n````\n'
 * @since 3.1.13
 */
export function codeBlock(code: string, language = ''): string {
  let longest = 2;
  for (const [run] of code.matchAll(/`{3,}/g)) longest = Math.max(longest, run.length);
  const fence = '`'.repeat(longest + 1);
  const content = code === '' || code.endsWith('\n') ? code : `${code}\n`;
  return `${fence}${language.replace(/[`\s]/g, '')}\n${content}${fence}\n`;
}
