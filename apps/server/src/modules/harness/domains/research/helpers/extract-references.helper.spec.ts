import { describe, expect, it } from 'vitest';

import { extractReferences } from './extract-references.helper.js';

describe('extractReferences', () => {
  it('retains fetched content and excludes search-list results', () => {
    const fetched = { url: 'https://example.com', content: 'Full article' };

    expect(
      extractReferences([
        {
          toolName: 'serperWebSearch',
          result: { results: [{ link: 'https://example.com' }] },
        },
        { toolName: 'webFetch', result: fetched },
      ]),
    ).toEqual([fetched]);
  });
});
