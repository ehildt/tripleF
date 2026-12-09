import { describe, expect, it } from 'vitest';

import { stripInternalSourceReferences } from './strip-internal-source-references.helper.js';

describe('stripInternalSourceReferences', () => {
  it('removes known internal media sources while retaining external citations', () => {
    expect(
      stripInternalSourceReferences({
        sources: [
          { url: '/api/v1/object-storage/session/conversation/hash' },
          { url: '/storage/hash' },
          { url: 'https://nodejs.org/' },
          { url: 'not-a-url' },
        ],
      }),
    ).toEqual({
      sources: [{ url: 'https://nodejs.org/' }, { url: 'not-a-url' }],
    });
  });

  it('leaves unrelated shapes unchanged', () => {
    const value = { sources: 'invalid', text: '/storage/hash' };
    expect(stripInternalSourceReferences(value)).toBe(value);
  });
});
