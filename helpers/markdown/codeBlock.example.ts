/**
 * This file is part of helpers4.
 * Copyright (C) 2026 baxyz
 * SPDX-License-Identifier: LGPL-3.0-or-later
 */

import type { HelperExamples } from '../../scripts/examples/types';
import { codeBlock } from './codeBlock';

const examples: HelperExamples = {
  helper: 'codeBlock',
  category: 'markdown',
  examples: [
    {
      title: 'Put code in a comment',
      description: 'Fences the code, with its language for the colors.',
      code: `codeBlock('const a = 1;', 'ts')
// => '\`\`\`ts\\nconst a = 1;\\n\`\`\`\\n'`,
      assert: () => {
        if (codeBlock('const a = 1;', 'ts') !== '```ts\nconst a = 1;\n```\n') throw new Error('Unexpected block');
      },
    },
    {
      title: 'Quote Markdown that has code blocks',
      description: 'The fence is made longer than the ones in the text, so the text cannot close it.',
      code: `codeBlock('\`\`\`\\nnested\\n\`\`\`')
// => '\`\`\`\`\\n\`\`\`\\nnested\\n\`\`\`\\n\`\`\`\`\\n'`,
      assert: () => {
        if (codeBlock('```\nnested\n```') !== '````\n```\nnested\n```\n````\n') throw new Error('Unexpected block');
      },
    },
  ],
};

export default examples;
