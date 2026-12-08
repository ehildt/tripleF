import { describe, expect, it } from 'vitest';

import { getRequiredTemplateKeys } from './get-required-template-keys.helper.js';

describe('getRequiredTemplateKeys', () => {
  it('uses snippet presets for composed templates', () => {
    expect(getRequiredTemplateKeys('news')).toEqual(
      expect.arrayContaining(['headline', 'lead']),
    );
  });

  it('uses the response schema for fixed templates', () => {
    expect(getRequiredTemplateKeys('describe')).toEqual(
      expect.arrayContaining(['category']),
    );
  });

  it('returns no keys for text and unknown templates', () => {
    expect(getRequiredTemplateKeys('text')).toEqual([]);
    expect(getRequiredTemplateKeys('unknown')).toEqual([]);
  });
});
