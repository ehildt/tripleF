import { describe, expect, it } from 'vitest';

import { mergeDocumentMeta } from './merge-document-meta.helper.js';

describe('mergeDocumentMeta', () => {
  it('deduplicates both sources with incoming precedence and stable ordering', () => {
    const incoming = {
      name: 'fresh.pdf',
      type: 'application/pdf',
      hash: 'shared-doc',
      size: 100,
    };

    expect(
      mergeDocumentMeta({
        referenced: [
          { name: 'old.pdf', hash: 'shared-doc', type: '' },
          { name: 'referenced.txt', hash: 'referenced-doc' },
          { name: 'duplicate.txt', hash: 'referenced-doc' },
        ],
        incoming: [
          incoming,
          { ...incoming },
          { name: 'new.txt', type: 'text/plain', hash: 'new-doc' },
        ],
      }),
    ).toEqual([
      { name: 'referenced.txt', type: '', hash: 'referenced-doc' },
      incoming,
      { name: 'new.txt', type: 'text/plain', hash: 'new-doc' },
    ]);
  });

  it('returns an empty list when neither source has documents', () => {
    expect(mergeDocumentMeta({ referenced: [], incoming: [] })).toEqual([]);
  });
});
