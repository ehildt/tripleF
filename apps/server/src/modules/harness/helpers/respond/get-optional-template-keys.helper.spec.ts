import { describe, expect, it } from 'vitest';

import { getOptionalTemplateKeys } from './get-optional-template-keys.helper.js';

describe('getOptionalTemplateKeys', () => {
  it('uses snippet presets for composed templates', () => {
    expect(getOptionalTemplateKeys('news')).toEqual(
      expect.arrayContaining(['sources']),
    );
  });

  it('uses the response schema for fixed templates', () => {
    expect(getOptionalTemplateKeys('describe')).toEqual(
      expect.arrayContaining(['note']),
    );
  });

  it('returns no keys for text and unknown templates', () => {
    expect(getOptionalTemplateKeys('text')).toEqual([]);
    expect(getOptionalTemplateKeys('unknown')).toEqual([]);
  });
});
